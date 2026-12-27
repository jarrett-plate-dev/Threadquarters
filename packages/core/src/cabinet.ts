import type { AgentId } from "./agent.ts";

/** Something an agent suggested, filed until you decide. */
export interface Recommendation {
  id: string;
  text: string;
  source: string;
  agentId: AgentId;
  agentName: string;
  projectId: string | null;
  project: string | null;
  /** When the agent said it. */
  at: string;
  verdict: Verdict | null;
}

/** "board": make it a backlog note. "agent": tell the agent to go ahead. */
export type Verdict = "board" | "agent" | "dismissed";
