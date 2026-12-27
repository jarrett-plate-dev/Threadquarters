import type { Agent, AgentId, AgentState } from "@office/core";
import type { Play } from "./sounds.ts";

const NEEDS_YOU: ReadonlySet<AgentState> = new Set(["waiting", "failed"]);

/** Rings when an agent gets stuck on you. Unlike the sounds of the room, also while you look at another tab, but never while you focus. */
export class CallForYou {
  readonly #play: Play;
  #stuck: ReadonlySet<AgentId> | null = null;

  constructor(play: Play) {
    this.#play = play;
  }

  /** The first list is how you find the office, and nothing to ring about. */
  hear(agents: Iterable<Agent>, isFocusing: boolean): void {
    const before = this.#stuck;
    this.#stuck = new Set([...agents].filter(({ leadId, state }) => leadId === null && NEEDS_YOU.has(state)).map(({ id }) => id));
    if (before !== null && !isFocusing && [...this.#stuck].some((id) => !before.has(id))) this.#play("needs-you");
  }
}
