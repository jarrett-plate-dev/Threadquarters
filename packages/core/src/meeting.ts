import type { AgentId } from "./agent.ts";
import type { Activity } from "./talk.ts";
import { minutesBetween } from "./timer.ts";

/** What went wrong or held an agent up while it was at it. */
export type Hiccup =
  /** Something it ran or used didn't work. */
  | { kind: "failed"; times: number; last: string }
  /** It couldn't go on without your answer. */
  | { kind: "waited"; minutes: number }
  /** It had so much to remember that it had to sum it all up, which loses details. */
  | { kind: "condensed"; times: number };

/** Its own to-do list. Not every agent keeps one. */
export interface Steps {
  done: number;
  all: number;
}

/** What an agent has to say in a meeting, read from what it did. Nobody is interrupted for it. */
export interface Report {
  agentId: AgentId;
  /** What you last asked for. */
  task: string | null;
  startedAt: string | null;
  /** Null while it is still at it. */
  endedAt: string | null;
  steps: Steps | null;
  now: Activity | null;
  lastWords: string | null;
  hiccups: Hiccup[];
  /** How long it was at it each time before, in minutes. */
  earlier: number[];
}

/** What an agent answered when you asked it in a meeting. Without text or a problem it is still thinking. */
export interface Aside {
  agentId: AgentId;
  askedAt: string;
  text: string | null;
  problem: string | null;
}

export type TimeLeft =
  | { kind: "done" }
  /** By its to-do list. The minutes are missing as long as no step is done to measure by. */
  | { kind: "steps"; steps: number; minutes: number | null }
  /** By how long it was at it the other times. */
  | { kind: "earlier"; minutes: number }
  /** It was hardly ever at it for this long. */
  | { kind: "longer-than-usual" }
  | { kind: "unknown" };

/** Fewer times than this say nothing about the next one. */
const ENOUGH_TIMES = 3;

/** A guess, and an honest one: it says so when there is nothing to go by. */
export function timeLeft({ startedAt, endedAt, steps, hiccups, earlier }: Report, now: string): TimeLeft {
  if (endedAt !== null) return { kind: "done" };
  const soFar = startedAt === null ? 0 : Math.max(0, minutesBetween(startedAt, now));
  if (steps !== null && steps.all > steps.done) {
    const left = steps.all - steps.done;
    // Waiting for you says nothing about how fast it works.
    const worked = soFar - hiccups.reduce((sum, hiccup) => sum + (hiccup.kind === "waited" ? hiccup.minutes : 0), 0);
    const minutes = steps.done === 0 ? null : Math.max(1, Math.round((worked / steps.done) * left));
    return { kind: "steps", steps: left, minutes };
  }
  if (earlier.length < ENOUGH_TIMES) return { kind: "unknown" };
  // Somebody who is at it for an hour already is not having one of the five-minute turns.
  const longer = earlier.filter((minutes) => minutes > soFar).toSorted((a, b) => a - b);
  if (longer.length < ENOUGH_TIMES) return { kind: "longer-than-usual" };
  return { kind: "earlier", minutes: longer[Math.floor(longer.length / 2)]! - soFar };
}
