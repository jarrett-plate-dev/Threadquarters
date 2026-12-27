import type { AgentId } from "./agent.ts";

/** One line in the office log. Lines are only ever added. */
export interface LogEntry {
  /** Counts up without gaps, so a missing line would show. */
  seq: number;
  /** When it happened, as the source reports it. */
  at: string;
  /** When the office wrote it down. Later than `at` when the office was closed at the time. */
  recordedAt: string;
  who: "you" | "agent" | "office";
  /** The team it is about. Null when it is about none, and on lines from before there were several. */
  source: string | null;
  agentId: AgentId | null;
  agentName: string | null;
  text: string;
}

export interface LogPage {
  /** Newest first. */
  entries: LogEntry[];
  hasOlder: boolean;
}
