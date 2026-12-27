import { describe, expect, it } from "vitest";
import { timeLeft, type Report } from "./meeting.ts";

const NOW = "2026-12-24T12:30:00.000Z";

const reportOf = (change: Partial<Report>): Report => ({
  agentId: "t:1",
  task: "Fix the form",
  startedAt: "2026-12-24T12:00:00.000Z",
  endedAt: null,
  steps: null,
  now: null,
  lastWords: null,
  hiccups: [],
  earlier: [],
  ...change,
});

describe("how much longer it takes", () => {
  it("goes by the steps that are done", () => {
    expect(timeLeft(reportOf({ steps: { done: 3, all: 5 } }), NOW)).toEqual({ kind: "steps", steps: 2, minutes: 20 });
  });

  it("doesn't count the time it waited for you", () => {
    const report = reportOf({ steps: { done: 2, all: 4 }, hiccups: [{ kind: "waited", minutes: 20 }] });
    expect(timeLeft(report, NOW)).toEqual({ kind: "steps", steps: 2, minutes: 10 });
  });

  it("makes no guess before the first step is done", () => {
    expect(timeLeft(reportOf({ steps: { done: 0, all: 4 } }), NOW)).toEqual({ kind: "steps", steps: 4, minutes: null });
  });

  it("goes by earlier times when there is no list, or the list is done and the work isn't", () => {
    const earlier = [2, 50, 1, 40, 3, 35];
    expect(timeLeft(reportOf({ earlier }), NOW)).toEqual({ kind: "earlier", minutes: 10 });
    expect(timeLeft(reportOf({ earlier, steps: { done: 4, all: 4 } }), NOW)).toEqual({ kind: "earlier", minutes: 10 });
  });

  it("says so when it takes longer than the other times", () => {
    expect(timeLeft(reportOf({ earlier: [2, 5, 1, 40] }), NOW)).toEqual({ kind: "longer-than-usual" });
  });

  it("admits it when there is nothing to go by", () => {
    expect(timeLeft(reportOf({ earlier: [60, 90] }), NOW)).toEqual({ kind: "unknown" });
  });

  it("has nothing left once it is done, whatever the list says", () => {
    expect(timeLeft(reportOf({ endedAt: NOW, steps: { done: 3, all: 5 } }), NOW)).toEqual({ kind: "done" });
  });
});
