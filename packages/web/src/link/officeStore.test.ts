import { effect } from "@preact/signals";
import { AS_BUILT, type Agent, type Card, type ServerMessage, type SourceStatus } from "@office/core";
import { beforeEach, expect, it } from "vitest";
import { OfficeStore } from "./officeStore.ts";

const status = (source: string): SourceStatus => ({ source, place: source, label: source, half: "left", state: "connected", problem: null, needsConnecting: false });

let store: OfficeStore;
const hear = (source: string, change: Partial<SourceStatus> = {}) => store.apply({ type: "source-status", status: { ...status(source), ...change } });

beforeEach(() => {
  store = new OfficeStore();
});

it("keeps every team on its side when one loses its line", () => {
  hear("pc");
  hear("mac");
  hear("pc", { state: "offline" });
  expect(store.sources.value.map(({ source, state }) => `${source} ${state}`)).toEqual(["pc offline", "mac connected"]);
});

it("takes in everything of a welcome at once, so nobody belongs to a team that isn't there", () => {
  const seen: string[] = [];
  effect(() => void seen.push(`${store.sources.value.map(({ source }) => source).join()} ${[...store.agents.value.keys()].join()}`));
  const welcome = (source: string) =>
    ({
      type: "welcome", agents: [{ id: `${source}:1`, source } as Agent], sources: [status(source)], projects: [], models: [], cards: [], recommendations: [],
      room: AS_BUILT, timer: { timer: null, spells: [] }, asides: [], away: null, connectGuide: null, log: { entries: [], hasOlder: false },
    }) as unknown as Extract<ServerMessage, { type: "welcome" }>;
  store.apply(welcome("pc"));
  store.apply(welcome("mac"));
  expect(seen).toEqual([" ", "pc pc:1", "mac mac:1"]);
});

it("lists who needs you from every team, whoever waits longest first", () => {
  const card = (agentId: string | null, column: Card["column"], since: string) => ({ agentId, column, since }) as Card;
  store.apply({ type: "cards", cards: [card("late", "needs-you", "3"), card("busy", "in-progress", "1"), card("early", "needs-you", "2"), card(null, "backlog", "0")] });
  expect(store.needYou.value).toEqual(["early", "late"]);
});
