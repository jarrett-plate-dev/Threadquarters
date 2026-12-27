import { WORK_KINDS, type Agent, type AgentId, type WorkKind, type WorkList } from "@office/core";

export const WORK_WORDS: Record<WorkKind, string> = { research: "Researching", build: "Building", test: "Testing" };

export type WorkCounts = Readonly<Record<WorkKind, number>>;

/** How many of those who work do each kind. */
export function countWork(work: WorkList, agents: ReadonlyMap<AgentId, Agent>): WorkCounts {
  const busy = [...agents.values()].filter(({ state }) => state === "working");
  const count = (kind: WorkKind) => busy.filter(({ id }) => work[id] === kind).length;
  return { research: count("research"), build: count("build"), test: count("test") };
}

/** "3 researching, 1 testing". Empty when everybody thinks or writes. */
export const workInWords = (counts: WorkCounts): string =>
  WORK_KINDS.filter((kind) => counts[kind] > 0).map((kind) => `${counts[kind]} ${WORK_WORDS[kind].toLowerCase()}`).join(", ");
