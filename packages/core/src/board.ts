/**
 * The whiteboard's rules, as plain functions. The server applies them; the browser uses the
 * same ones to say no before anything is sent.
 *
 * A lead's card is never placed by hand. It follows from what the agent is doing, so the board
 * can't disagree with the office. Only notes and "parked" are saved.
 */
import type { Agent, AgentId } from "./agent.ts";
import type { WorkOrder } from "./order.ts";

export const COLUMNS = ["needs-you", "backlog", "in-progress", "today", "week"] as const;
export type Column = (typeof COLUMNS)[number];
export type Destination = Column | "archive";

export const COLUMN_TITLES: Record<Destination, string> = {
  "needs-you": "Needs you",
  backlog: "Backlog",
  "in-progress": "In progress",
  today: "Completed today",
  week: "Completed this week",
  archive: "Archive",
};

/** Something you wrote down that no agent has started on. */
export interface Note {
  id: string;
  /** The team it is for, see SourceStatus. */
  source: string;
  text: string;
  projectId: string | null;
  order: WorkOrder;
  createdAt: string;
  doneAt: string | null;
}

/** A lead moved to the backlog. It counts only until the agent does something new. */
export interface Parking {
  agentId: AgentId;
  since: string;
}

export type Flag = "question" | "review" | "failed" | "stopped";

export interface Card {
  id: string;
  source: string;
  kind: "agent" | "note";
  column: Column;
  title: string;
  projectId: string | null;
  /** How the agent should work once you start one. Null for agents, who already have. */
  order: WorkOrder | null;
  agentId: AgentId | null;
  flag: Flag | null;
  since: string;
}

const DAY_MS = 24 * 60 * 60 * 1000;
const WEEK_DAYS = 7;

/** Null once it is more than a week old: it falls off the board by itself. */
function doneColumn(doneAt: string, now: Date): Column | null {
  const done = new Date(doneAt);
  if (done.toDateString() === now.toDateString()) return "today";
  return now.getTime() - done.getTime() < WEEK_DAYS * DAY_MS ? "week" : null;
}

const FLAGS: Record<Agent["state"], Flag | null> = {
  waiting: "question",
  finished: "review",
  failed: "failed",
  idle: "stopped",
  working: null,
};

function agentCard(agent: Agent, parked: Parking | undefined, now: Date): Card | null {
  if (agent.leadId !== null || agent.hidden) return null;
  const flag = FLAGS[agent.state];
  const isParked = flag !== null && parked?.since === agent.since;
  const column = agent.signedOffAt !== null ? doneColumn(agent.signedOffAt, now)
    : flag === null ? "in-progress"
    : isParked ? "backlog"
    : "needs-you";
  if (column === null) return null;
  return {
    id: `agent:${agent.id}`,
    source: agent.source,
    kind: "agent",
    column,
    title: agent.name,
    projectId: agent.projectId,
    order: null,
    agentId: agent.id,
    flag: agent.signedOffAt === null ? flag : null,
    since: agent.signedOffAt ?? agent.since,
  };
}

export const noteCardId = (noteId: string): string => `note:${noteId}`;

function noteCard(note: Note, now: Date): Card | null {
  const column = note.doneAt === null ? "backlog" : doneColumn(note.doneAt, now);
  if (column === null) return null;
  return {
    id: noteCardId(note.id),
    source: note.source,
    kind: "note",
    column,
    title: note.text,
    projectId: note.projectId,
    order: note.order,
    agentId: null,
    flag: null,
    since: note.doneAt ?? note.createdAt,
  };
}

export function layOutBoard(agents: Iterable<Agent>, notes: Iterable<Note>, parked: Iterable<Parking>, now: Date): Card[] {
  const parkedBy = new Map([...parked].map((parking) => [parking.agentId, parking]));
  return [
    ...[...agents].map((agent) => agentCard(agent, parkedBy.get(agent.id), now)),
    ...[...notes].map((note) => noteCard(note, now)),
  ]
    .filter((card) => card !== null)
    .sort((a, b) => b.since.localeCompare(a.since));
}

export type MoveStep =
  | "park"
  | "unpark"
  | "sign-off"
  | "reopen"
  | "archive-agent"
  /** The agent needs to hear what to do next, so the browser opens the conversation. */
  | "ask"
  | "start"
  | "finish-note"
  | "reopen-note"
  | "archive-note";

export type MoveDecision = { step: MoveStep } | { refused: string } | null;

const isDone = (column: Destination) => column === "today" || column === "week";

/** What dropping a card somewhere means. Null when it means nothing. */
export function decideMove(card: Card, to: Destination): MoveDecision {
  if (to === card.column || (isDone(to) && isDone(card.column))) return null;
  return card.kind === "note" ? decideNoteMove(card, to) : decideAgentMove(card, to);
}

function decideNoteMove(card: Card, to: Destination): MoveDecision {
  if (to === "archive") return { step: "archive-note" };
  if (isDone(to)) return { step: "finish-note" };
  if (isDone(card.column)) return { step: "reopen-note" };
  if (to === "needs-you") return { refused: "That column is for agents who need you." };
  if (card.projectId === null) return { refused: "Pick a project for this note first, so an agent knows where to work." };
  return { step: "start" };
}

function decideAgentMove(card: Card, to: Destination): MoveDecision {
  if (card.column === "in-progress") return { refused: "Still working. It can move once it stops." };
  if (to === "archive") return { step: "archive-agent" };
  if (isDone(to)) return { step: "sign-off" };
  if (isDone(card.column)) return { step: "reopen" };
  if (to === "in-progress") return { step: "ask" };
  return { step: to === "backlog" ? "park" : "unpark" };
}
