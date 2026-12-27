import type { AgentId } from "./agent.ts";

/** Kinds of work that have a place of their own in the office: the library, the workshop and the lab. */
export const WORK_KINDS = ["research", "build", "test"] as const;
export type WorkKind = (typeof WORK_KINDS)[number];

/** By agent. Whoever isn't in it is at their desk: they think, write, or wait for helpers. */
export type WorkList = Readonly<Record<AgentId, WorkKind>>;
