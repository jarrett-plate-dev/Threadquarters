import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Reach } from "../../agents/agentSource.ts";
import type { T3Access } from "./access.ts";
import { KeyRefusedError } from "./line.ts";
import { T3Connection } from "./t3Connection.ts";

let attempts: PromiseWithResolvers<T3Access>[];
let connection: T3Connection;
let heard: Reach[];

beforeEach(() => {
  attempts = [];
  heard = [];
  const read = () => {
    attempts.push(Promise.withResolvers());
    return attempts.at(-1)!.promise;
  };
  connection = new T3Connection({ read, refused: "A new key, please." });
  connection.status.subscribe((reach) => heard.push(reach));
  connection.start();
});
afterEach(() => connection.stop());

it("asks for a new key only when T3 refused the old one", async () => {
  attempts[0]!.reject(new Error("Nobody there."));
  await vi.waitFor(() => expect(heard).toEqual([{ state: "offline", problem: "Nobody there.", needsConnecting: false }]));
  connection.retryNow();
  await vi.waitFor(() => expect(attempts).toHaveLength(2));
  attempts[1]!.reject(new KeyRefusedError());
  await vi.waitFor(() => expect(heard.at(-1)).toEqual({ state: "offline", problem: "A new key, please.", needsConnecting: true }));
});

it("tries again at once when a new key comes in during an attempt", async () => {
  connection.retryNow();
  expect(attempts).toHaveLength(1);
  attempts[0]!.reject(new KeyRefusedError());
  await vi.waitFor(() => expect(attempts).toHaveLength(2), { timeout: 500 });
});
