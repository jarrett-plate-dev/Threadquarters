import { expect, it, vi } from "vitest";
import { ModelCatalog } from "./modelCatalog.ts";
import { T3Commands } from "./t3Commands.ts";
import type { T3Connection } from "./t3Connection.ts";
import { ThreadBook } from "./threadBook.ts";

it("sends a message the way T3's own page does, so a busy agent picks it up along the way", async () => {
  const call = vi.fn(async (_method: string, _payload: object) => ({}));
  const commands = new T3Commands("t3", { call } as unknown as T3Connection, new ThreadBook("t3", () => null), new ModelCatalog("t3"));
  await commands.ask("t3:42", "And add a test");
  expect(call).toHaveBeenCalledOnce();
  expect(call.mock.calls[0]).toEqual([
    "orchestration.dispatchCommand",
    expect.objectContaining({ type: "message.dispatch", threadId: "42", text: "And add a test", dispatchMode: { type: "start_immediately" }, deliveryIntent: "steer" }),
  ]);
});
