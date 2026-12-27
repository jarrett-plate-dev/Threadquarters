import type { Activity, ActivityKind } from "@office/core";

const WORDS: Record<ActivityKind, (label: string) => string> = {
  command: (label) => `Running ${label}`,
  edit: (label) => `Editing ${label}`,
  search: (label) => `Searching for ${label}`,
  tool: (label) => `Using ${label}`,
  helper: (label) => `Waiting for ${label}`,
  // What it thinks or writes would be old by the time you read it.
  thinking: () => "Thinking",
  writing: () => "Writing",
};

export const describeActivity = ({ kind, label }: Activity): string => WORDS[kind](label);
