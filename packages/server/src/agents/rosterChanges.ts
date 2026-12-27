import type { Agent, AgentState } from "@office/core";

/** A change in somebody's situation, worded for the log. */
export interface RosterChange {
  at: string;
  who: "agent" | "office";
  text: string;
}

const LEAD_NEWS: Record<AgentState, string> = {
  working: "started working",
  waiting: "needs you",
  finished: "finished its turn",
  failed: "stopped on an error",
  idle: "stopped",
};

/** Some tools never say "finished" about helpers, only that they are no longer busy. */
const HELPER_NEWS: Record<AgentState, string> = {
  working: "started working",
  waiting: "needs you",
  finished: "finished helping and left",
  failed: "stopped on an error and left",
  idle: "finished helping and left",
};

export function describeChange(before: Agent | undefined, after: Agent, leadName: string | undefined, now: string): RosterChange[] {
  if (!before) return [{ at: after.createdAt, who: "agent", text: describeArrival(after, leadName) }];

  const isHelper = after.leadId !== null;
  const changes: RosterChange[] = [];
  if (before.name !== after.name) {
    changes.push({ at: now, who: "agent", text: `is now called "${after.name}" (was "${before.name}")` });
  }
  if (before.state !== after.state) {
    changes.push({ at: after.since, who: "agent", text: (isHelper ? HELPER_NEWS : LEAD_NEWS)[after.state] });
  }
  // Helpers are signed off by their tool the moment they are done, which says nothing new.
  if (!isHelper && before.signedOffAt === null && after.signedOffAt !== null) {
    changes.push({ at: after.signedOffAt, who: "office", text: "was signed off" });
  }
  if (!isHelper && before.signedOffAt !== null && after.signedOffAt === null) {
    changes.push({ at: now, who: "office", text: "was opened again" });
  }
  if (before.hidden !== after.hidden) {
    changes.push({ at: now, who: "office", text: after.hidden ? "was archived or put away for later" : "is back" });
  }
  return changes;
}

function describeArrival(agent: Agent, leadName: string | undefined): string {
  if (agent.leadId !== null) return leadName ? `came in to help "${leadName}"` : "came in to help";
  if (agent.signedOffAt !== null || agent.hidden) return "put on record (already done)";
  return agent.project ? `came in to work on ${agent.project}` : "came in";
}
