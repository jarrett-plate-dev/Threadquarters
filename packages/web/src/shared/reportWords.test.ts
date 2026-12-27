import type { Report } from "@office/core";
import { describe, expect, it } from "vitest";
import { hiccupInWords, inShort, leftInWords } from "./reportWords.ts";

const NOW = "2026-12-24T12:30:00.000Z";
const working = { state: "working", since: "2026-12-24T12:00:00.000Z" } as const;
const reportOf = (change: Partial<Report> = {}): Report => ({
  agentId: "t:1", task: null, startedAt: "2026-12-24T12:00:00.000Z", endedAt: null, steps: null, now: null, lastWords: null, hiccups: [], earlier: [], ...change,
});

describe("what a report says", () => {
  it("measures by the to-do list when there is one", () => {
    const report = reportOf({ steps: { done: 3, all: 5 }, hiccups: [{ kind: "failed", times: 2, last: "npm test" }] });
    expect(leftInWords(report, "working", NOW)).toBe("2 steps, about 20 min.");
    expect(inShort(report, working, NOW)).toBe("3 of 5 steps done, about 20 min to go. 2 things failed on the way.");
  });

  it("admits it when there is nothing to measure by", () => {
    expect(leftInWords(reportOf(), "working", NOW)).toMatch(/^Can't tell/);
    expect(inShort(reportOf(), working, NOW)).toBe("I've been at it for 30 min. I can't tell how much longer.");
  });

  it("tells you when it is up to you", () => {
    expect(leftInWords(reportOf({ steps: { done: 4, all: 5 } }), "waiting", NOW)).toBe("Nothing moves until you answer. After that, 1 step.");
    expect(inShort(reportOf(), { state: "waiting", since: "2026-12-24T12:25:00.000Z" }, NOW)).toBe("I need an answer from you. I've been waiting for 5 min.");
  });

  it("names what went wrong", () => {
    expect(hiccupInWords({ kind: "failed", times: 1, last: "npm test" })).toBe('1 thing failed, "npm test"');
    expect(hiccupInWords({ kind: "failed", times: 3, last: "npm test" })).toBe('3 things failed, the last one "npm test"');
    expect(hiccupInWords({ kind: "waited", minutes: 75 })).toBe("Waited 1 h 15 min for you");
  });
});
