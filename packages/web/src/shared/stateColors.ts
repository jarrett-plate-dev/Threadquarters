import type { AgentState } from "@office/core";

/** The same colour for the same situation everywhere: screens, name tags, lists. */
export const STATE_COLORS: Record<AgentState, string> = {
  working: "#6fb0da",
  waiting: "#f0a04b",
  finished: "#93c05e",
  failed: "#e5453f",
  idle: "#9b978e",
};

export const STATE_WORDS: Record<AgentState, string> = {
  working: "Working",
  waiting: "Has a question",
  finished: "Ready for you to check",
  failed: "Stopped on an error",
  idle: "Stopped",
};
