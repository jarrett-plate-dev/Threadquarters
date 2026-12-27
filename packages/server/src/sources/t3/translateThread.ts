import type { Agent, AgentId, AgentState } from "@office/core";
import type { T3Thread } from "./wire.ts";

const RUNNING = new Set(["queued", "preparing", "starting", "running", "waiting"]);

/** Starts with the office, so a thread that moved to another computer is somebody else there. */
export const agentIdOf = (source: string, threadId: string): AgentId => `${source}:${threadId}`;
export const threadIdOf = (id: AgentId): string => id.slice(id.indexOf(":") + 1);
/** Another thread in the same T3 Code. */
export const colleagueOf = (id: AgentId, threadId: string): AgentId => agentIdOf(id.slice(0, id.indexOf(":")), threadId);

/**
 * Helpers that a provider runs itself never get a run of their own: their status stays "idle"
 * and only activityRunStatus says they are busy.
 */
export function stateOf(thread: T3Thread): AgentState {
  if (thread.pendingRuntimeRequest || thread.hasActionableProposedPlan) return "waiting";
  if (thread.activityRunStatus || RUNNING.has(thread.status) || thread.pendingBackgroundTasks.length > 0) return "working";
  if (thread.status === "completed") return "finished";
  if (thread.status === "failed") return "failed";
  return "idle";
}

function sinceOf(thread: T3Thread, state: AgentState): string {
  // updatedAt moves with every message, so it is only a last resort.
  const fallback = thread.latestRunCompletedAt ?? thread.updatedAt;
  if (state === "waiting") return thread.pendingRuntimeRequest?.createdAt ?? fallback;
  if (state === "working") return thread.activityRunStartedAt ?? thread.latestRunStartedAt ?? thread.createdAt;
  return fallback;
}

export interface ThreadContext {
  source: string;
  projectTitle(projectId: string): string | null;
  environmentId: string | null;
  now: number;
}

/** Null for threads that are nobody in the office, such as side chats. */
export function toAgent(thread: T3Thread, context: ThreadContext): Agent | null {
  const { lineage } = thread;
  const { source } = context;
  if (lineage.sideChat) return null;
  const isHelper = lineage.relationshipToParent === "subagent" || lineage.workflowStep === true;
  const state = stateOf(thread);
  const snoozed = thread.snoozedUntil != null && Date.parse(thread.snoozedUntil) > context.now;
  return {
    id: agentIdOf(source, thread.id),
    source,
    name: thread.title,
    leadId: isHelper ? agentIdOf(source, lineage.rootThreadId) : null,
    projectId: thread.projectId,
    project: context.projectTitle(thread.projectId),
    model: thread.modelSelection?.model ?? null,
    state,
    since: sinceOf(thread, state),
    createdAt: thread.createdAt,
    signedOffAt: thread.settledAt ?? null,
    hidden: thread.archivedAt != null || thread.deletedAt != null || snoozed,
    reachable: !(isHelper && thread.creationSource === "provider"),
    url: context.environmentId ? `https://app.t3.codes/threads/${context.environmentId}/${encodeURIComponent(thread.id)}` : null,
  };
}
