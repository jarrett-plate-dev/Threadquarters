/**
 * What the office knows about an agent, whichever tool runs it.
 * Nothing in here may mention T3 Code: a source translates its own data into this shape.
 */
export type AgentId = string;

export type AgentState =
  | "working"
  /** Stopped on a question or approval that only the user can give. */
  | "waiting"
  /** Its turn ended. The user has not signed the work off yet. */
  | "finished"
  | "failed"
  | "idle";

export interface Agent {
  id: AgentId;
  /** The team it is in, see SourceStatus. */
  source: string;
  name: string;
  /** The top agent of the family. Null for a lead, who has a desk of their own. */
  leadId: AgentId | null;
  projectId: string | null;
  project: string | null;
  model: string | null;
  state: AgentState;
  /** When the current state began, ISO time. */
  since: string;
  createdAt: string;
  signedOffAt: string | null;
  /** Archived, deleted or put away for later: neither in the office nor on the board. */
  hidden: boolean;
  /** False for helpers that only take orders from their lead. */
  reachable: boolean;
  /** Where to open this agent in its own tool. */
  url: string | null;
}

export interface Project {
  id: string;
  source: string;
  name: string;
  folder: string;
  /** The Model an agent gets here when you don't pick one. Null when the tool hasn't said. */
  usualModel: string | null;
}

export const isBusy = (agent: Agent): boolean => agent.state === "working" || agent.state === "waiting";

/** Leads stay until they are signed off. Helpers come in for a job and leave when it is done. */
export function isInOffice(agent: Agent, find: (id: AgentId) => Agent | undefined): boolean {
  if (agent.hidden || agent.signedOffAt !== null) return false;
  if (agent.leadId === null) return true;
  const lead = find(agent.leadId);
  return isBusy(agent) && lead !== undefined && !lead.hidden && lead.signedOffAt === null;
}
