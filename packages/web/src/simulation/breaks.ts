import type { Agent, AgentId } from "@office/core";
import type { Purpose } from "./pieces.ts";

type Range = readonly [least: number, most: number];

/** In seconds: how long somebody sits still. Whoever has their hand up doesn't leave their desk. */
const SITS_FOR: Partial<Record<Agent["state"], Range>> = { working: [150, 420], finished: [20, 70], idle: [20, 70] };
/** And how long something else keeps them busy. */
const FUN: Range = [12, 32];
const NAP: Range = [60, 180];
/** And how long somebody works at the same bench or bookcase before they fetch something from another. */
const SAME_PLACE: Range = [40, 110];
/** With nothing to do for this many minutes, they are tired of it. */
const TIRED_AFTER = 20;
const RATHER_SITS_BACK = 0.3;

export interface Break {
  /** What they feel like, the best first. */
  purposes: readonly Purpose[];
  seconds: number;
}

/** When people get up for no good reason, and what for. */
export class Breaks {
  readonly #random: () => number;
  readonly #now: () => number;
  readonly #waiting = new Map<AgentId, { state: Agent["state"]; left: number }>();
  readonly #last = new Map<AgentId, string>();
  readonly #samePlace = new Map<AgentId, number>();

  /** `random` gives numbers from 0 up to 1, and `now` milliseconds. */
  constructor(random: () => number, now: () => number) {
    this.#random = random;
    this.#now = now;
  }

  /** What somebody feels like doing after so many more seconds at their work. Mostly nothing. */
  next({ id, state, since }: Agent, seconds: number): Break | null {
    const range = SITS_FOR[state];
    if (!range) return null;
    let waiting = this.#waiting.get(id);
    if (waiting?.state !== state) this.#waiting.set(id, (waiting = { state, left: this.#within(range) }));
    waiting.left -= seconds;
    if (waiting.left > 0) return null;
    this.#waiting.delete(id);
    const isTired = state !== "working" && this.#now() - Date.parse(since) > TIRED_AFTER * 60_000;
    if (isTired) return { purposes: ["sleep", "rest", "fun"], seconds: this.#within(NAP) };
    return { purposes: this.#random() < RATHER_SITS_BACK ? ["rest", "fun"] : ["fun"], seconds: this.#within(FUN) };
  }

  /** Whether somebody has worked at the same spot for long enough after so many more seconds. */
  wantsAnotherPlace(id: AgentId, seconds: number): boolean {
    const left = (this.#samePlace.get(id) ?? this.#within(SAME_PLACE)) - seconds;
    if (left > 0) this.#samePlace.set(id, left);
    else this.#samePlace.delete(id);
    return left <= 0;
  }

  /** The piece somebody was at the last time, so they do something else now. */
  lastOf(id: AgentId): string | null {
    return this.#last.get(id) ?? null;
  }

  remember(id: AgentId, piece: string): void {
    this.#last.set(id, piece);
  }

  forget(id: AgentId): void {
    this.#waiting.delete(id);
    this.#last.delete(id);
    this.#samePlace.delete(id);
  }

  #within([least, most]: Range): number {
    return least + this.#random() * (most - least);
  }
}
