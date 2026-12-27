import { describe, expect, it } from "vitest";
import type { Agent } from "./agent.ts";
import { decideMove, layOutBoard, type Card, type Note } from "./board.ts";
import { USUAL_ORDER } from "./order.ts";

const NOW = new Date(2026, 11, 24, 15, 0);
const hoursAgo = (hours: number) => new Date(NOW.getTime() - hours * 3_600_000).toISOString();

const agent = (change: Partial<Agent>): Agent => ({
  id: "a", source: "t", name: "Fix the form", leadId: null, projectId: "shop", project: "Shop", model: null, state: "working",
  since: hoursAgo(1), createdAt: hoursAgo(2), signedOffAt: null, hidden: false, reachable: true, url: null, ...change,
});
const note = (change: Partial<Note>): Note => ({ id: "n", source: "t", text: "Later", projectId: null, order: USUAL_ORDER, createdAt: hoursAgo(1), doneAt: null, ...change });
const columnOf = (one: Agent, parkedSince?: string) =>
  layOutBoard([one], [], parkedSince ? [{ agentId: one.id, since: parkedSince }] : [], NOW)[0]?.column;

describe("where a card hangs", () => {
  it("follows from what the agent is doing", () => {
    expect(columnOf(agent({ state: "working" }))).toBe("in-progress");
    for (const state of ["waiting", "finished", "failed", "idle"] as const) expect(columnOf(agent({ state }))).toBe("needs-you");
  });

  it("goes to today, then to this week, then off the board", () => {
    expect(columnOf(agent({ state: "finished", signedOffAt: hoursAgo(3) }))).toBe("today");
    expect(columnOf(agent({ state: "finished", signedOffAt: hoursAgo(30) }))).toBe("week");
    expect(columnOf(agent({ state: "finished", signedOffAt: hoursAgo(24 * 8) }))).toBeUndefined();
  });

  it("stays in the backlog only until the agent does something new", () => {
    const parked = agent({ state: "finished" });
    expect(columnOf(parked, parked.since)).toBe("backlog");
    expect(columnOf({ ...parked, since: hoursAgo(0) }, parked.since)).toBe("needs-you");
    expect(columnOf({ ...parked, state: "working" }, parked.since)).toBe("in-progress");
  });

  it("leaves out helpers and hidden agents", () => {
    expect(columnOf(agent({ leadId: "b" }))).toBeUndefined();
    expect(columnOf(agent({ hidden: true }))).toBeUndefined();
  });
});

describe("moving a card", () => {
  const cardOf = (one: Agent): Card => layOutBoard([one], [], [], NOW)[0]!;
  const noteCard = (change: Partial<Note>): Card => layOutBoard([], [note(change)], [], NOW)[0]!;

  it("means something different for each place", () => {
    const done = cardOf(agent({ state: "finished" }));
    expect(decideMove(done, "today")).toEqual({ step: "sign-off" });
    expect(decideMove(done, "backlog")).toEqual({ step: "park" });
    expect(decideMove(done, "archive")).toEqual({ step: "archive-agent" });
    expect(decideMove(done, "in-progress")).toEqual({ step: "ask" });
    expect(decideMove(done, "needs-you")).toBeNull();
    expect(decideMove(cardOf(agent({ signedOffAt: hoursAgo(1) })), "needs-you")).toEqual({ step: "reopen" });
  });

  it("never touches an agent at work", () => {
    for (const to of ["backlog", "today", "archive"] as const) expect(decideMove(cardOf(agent({})), to)).toHaveProperty("refused");
  });

  it("starts an agent on a note only when it knows where", () => {
    expect(decideMove(noteCard({}), "in-progress")).toHaveProperty("refused");
    expect(decideMove(noteCard({ projectId: "shop" }), "in-progress")).toEqual({ step: "start" });
    expect(decideMove(noteCard({ projectId: "shop" }), "today")).toEqual({ step: "finish-note" });
    expect(decideMove(noteCard({ doneAt: hoursAgo(1) }), "backlog")).toEqual({ step: "reopen-note" });
  });
});
