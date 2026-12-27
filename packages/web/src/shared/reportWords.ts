import { minutesBetween, timeLeft, type Agent, type AgentState, type Hiccup, type Report } from "@office/core";
import { inWords } from "./timerWords.ts";

const LONGEST_NAME = 60;

const times = (count: number, what: string): string => (count === 1 ? `1 ${what}` : `${count} ${what}s`);
const quoted = (text: string): string => `"${text.length > LONGEST_NAME ? `${text.slice(0, LONGEST_NAME - 1)}…` : text}"`;

/** How much longer it takes, and what that is based on. */
export function leftInWords(report: Report, state: AgentState, now: string): string {
  const left = timeLeft(report, now);
  const steps = left.kind === "steps" ? times(left.steps, "step") : null;
  if (state === "finished") return "Nothing. It's ready for you to check.";
  if (state === "waiting") return `Nothing moves until you answer.${steps ? ` After that, ${steps}.` : ""}`;
  if (state !== "working") return `They stopped before it was done.${steps ? ` ${steps} left.` : ""}`;
  switch (left.kind) {
    case "steps":
      return left.minutes === null ? `${steps}. Too early to say how long that takes.` : `${steps}, about ${inWords(left.minutes)}.`;
    case "earlier":
      return `About ${inWords(left.minutes)}, going by the other times. There is no to-do list to measure by.`;
    case "longer-than-usual":
      return "It takes longer than the other times. There is no to-do list to measure by.";
    case "done":
    case "unknown":
      return "Can't tell. There is no to-do list to measure by.";
  }
}

export function hiccupInWords(hiccup: Hiccup): string {
  switch (hiccup.kind) {
    case "failed":
      return `${times(hiccup.times, "thing")} failed, ${hiccup.times === 1 ? "" : "the last one "}${quoted(hiccup.last)}`;
    case "waited":
      return `Waited ${inWords(hiccup.minutes)} for you`;
    case "condensed":
      return hiccup.times === 1 ? "Ran out of memory once and had to sum it all up" : `Ran out of memory ${hiccup.times} times and had to sum it all up`;
  }
}

/** What they say out loud at the table. */
export function inShort(report: Report, { state, since }: Pick<Agent, "state" | "since">, now: string): string {
  const failed = report.hiccups.find((hiccup) => hiccup.kind === "failed");
  if (state === "finished") return "I'm done. Have a look when you can.";
  if (state === "waiting") return `I need an answer from you. I've been waiting for ${inWords(Math.max(1, minutesBetween(since, now)))}.`;
  if (state !== "working") return failed ? `I'm stuck. ${quoted(failed.last)} failed.` : "I stopped before I was done.";
  const left = timeLeft(report, now);
  const trouble = failed ? ` ${times(failed.times, "thing")} failed on the way.` : "";
  const soFar = report.startedAt === null ? "I've just started." : `I've been at it for ${inWords(Math.max(1, minutesBetween(report.startedAt, now)))}.`;
  if (left.kind === "steps" && report.steps) {
    return `${report.steps.done} of ${times(report.steps.all, "step")} done${left.minutes === null ? "" : `, about ${inWords(left.minutes)} to go`}.${trouble}`;
  }
  if (left.kind === "earlier") return `${soFar} About ${inWords(left.minutes)} to go, I'd say.${trouble}`;
  return `${soFar} I can't tell how much longer.${trouble}`;
}
