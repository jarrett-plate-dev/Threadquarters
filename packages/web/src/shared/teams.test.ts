import type { Agent, Card, SourceStatus } from "@office/core";
import { expect, it } from "vitest";
import { marksFor } from "./teamLook.ts";
import { newsFrom } from "./teamNews.ts";

const pc = { source: "pc", place: "Windows", state: "connected", half: "left" } as SourceStatus;
const mac = { source: "mac", place: "Mac", state: "connected", half: "right" } as SourceStatus;
const agent = (source: string, state: string) => ({ source, state }) as Agent;
const card = (source: string, column: string) => ({ source, column }) as Card;
const AGENTS = [agent("mac", "working"), agent("mac", "waiting"), agent("pc", "working")];
const CARDS = [card("mac", "needs-you"), card("mac", "backlog"), card("pc", "needs-you")];

it("tells how it's going with one team, and only that one", () => {
  expect(newsFrom([mac], AGENTS, CARDS)).toEqual({ places: "Mac", needYou: 1, words: "1 working · 1 needs you" });
  expect(newsFrom([mac], [], [])).toEqual({ places: "Mac", needYou: 0, words: "Nobody working" });
});

it("adds up what shares a door", () => {
  expect(newsFrom([pc, mac], AGENTS, CARDS)).toEqual({ places: "Windows & Mac", needYou: 2, words: "2 working · 2 need you" });
});

it("says so when the other computer can't be reached", () => {
  expect(newsFrom([{ ...mac, state: "offline" }], AGENTS, []).words).toBe("Not reachable");
});

it("marks teams only when there is more than one to tell apart", () => {
  expect(marksFor([pc]).size).toBe(0);
  const marks = marksFor([pc, mac]);
  expect(marks.get("mac")?.place).toBe("Mac");
  expect(marks.get("mac")?.color).not.toBe(marks.get("pc")?.color);
});

it("keeps the colour of each half, whichever team was connected first", () => {
  expect([...marksFor([mac, pc])].sort()).toEqual([...marksFor([pc, mac])].sort());
  const attic = { ...pc, source: "attic", place: "Attic" };
  const colors = [...marksFor([pc, mac, attic]).values()].map(({ color }) => color);
  expect(new Set(colors).size).toBe(3);
});
