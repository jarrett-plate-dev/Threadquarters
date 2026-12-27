import type { AgentTalk } from "@office/core";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Album } from "./album.ts";
import { ModelCatalog } from "./modelCatalog.ts";
import type { T3Connection } from "./t3Connection.ts";
import { T3Source } from "./t3Source.ts";
import { ThreadBook } from "./threadBook.ts";

const NOW = "2026-12-24T10:00:00.000Z";
const says = (text: string) => ({
  kind: "snapshot",
  projection: { runs: [], visibleTurnItems: [{ item: { id: "1", type: "assistant_message", status: "completed", updatedAt: NOW, text } }] },
});

let source: T3Source;
/** The threads T3 sends live right now. */
let live: Map<string, (value: unknown) => void>;
let asked: number;

beforeEach(() => {
  vi.useFakeTimers();
  live = new Map();
  asked = 0;
  const connection: Partial<T3Connection> = {
    subscribe: (_method: string, payload: unknown, onValue: (value: unknown) => void) => {
      const { threadId } = payload as { threadId: string };
      asked++;
      live.set(threadId, onValue);
      return () => void live.delete(threadId);
    },
  };
  const t3 = connection as T3Connection;
  source = new T3Source({ id: "t3", place: "Here", label: "T3 Code" }, t3, new ThreadBook("t3", () => null), new ModelCatalog("t3"), new Album("t3", t3, false));
});
afterEach(() => {
  vi.useRealTimers();
});

it("asks T3 once for a thread, however many want to hear it", () => {
  const heard: string[] = [];
  const hear = (who: string) => ({ utterances }: AgentTalk) => void heard.push(`${who}: ${utterances.map(({ text }) => text).join()}`);
  const stopFirst = source.follow("t3:7", hear("first"));
  live.get("7")!(says("Hello"));
  vi.advanceTimersByTime(200);
  // Whoever comes later doesn't have to wait for the next word.
  const stopSecond = source.follow("t3:7", hear("second"));
  expect(heard).toEqual(["first: Hello", "second: Hello"]);
  stopFirst();
  live.get("7")!(says("Goodbye"));
  vi.advanceTimersByTime(200);
  expect(heard.slice(2)).toEqual(["second: Goodbye"]);
  expect([asked, live.size]).toEqual([1, 1]);
  stopSecond();
  expect(live.size).toBe(0);
  source.follow("t3:7", hear("third"));
  expect([asked, live.size, heard.length]).toEqual([2, 1, 3]);
});
