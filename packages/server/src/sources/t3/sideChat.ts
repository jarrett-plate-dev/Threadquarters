import { randomUUID } from "node:crypto";
import { aMessage, BY_YOU, dispatch } from "./dispatch.ts";
import type { T3Connection } from "./t3Connection.ts";
import { sideChatItemSchema } from "./wire.ts";

/** Long enough for one that thinks before it speaks. */
const LIMIT_MS = 180_000;
const OVER = new Set(["completed", "failed", "interrupted", "cancelled"]);

/**
 * Asks an agent something next to its work. T3 opens a second conversation that knows the first
 * one, so the agent goes on undisturbed and never hears about it.
 */
export async function askInSideChat(connection: T3Connection, threadId: string, text: string): Promise<string> {
  const sideChat = randomUUID();
  await dispatch(connection, {
    type: "thread.fork",
    sourceThreadId: threadId,
    targetThreadId: sideChat,
    sourcePoint: { type: "latest_stable" },
    sideChat: true,
    title: "Asked in a meeting",
    ...BY_YOU,
  });
  try {
    const answer = hearAnswer(connection, sideChat);
    // Nobody waits for the answer yet if sending goes wrong, and then that is the error that counts.
    answer.catch(() => {});
    await dispatch(connection, aMessage(sideChat, text));
    return await answer;
  } finally {
    // It has done its job. Left open, every meeting would leave a pile of them behind.
    await dispatch(connection, { type: "thread.archive", threadId: sideChat }).catch(() => {});
  }
}

/** The last thing said by the time the one turn in there is over. */
function hearAnswer(connection: T3Connection, threadId: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const said = new Map<string, string>();
    const finish = (settle: () => void) => {
      clearTimeout(limit);
      stop();
      settle();
    };
    const limit = setTimeout(() => finish(() => reject(new Error("It took too long to answer."))), LIMIT_MS);
    const stop = connection.subscribe("orchestration.subscribeThread", { threadId, acceptBoundedSnapshot: true }, (value) => {
      const parsed = sideChatItemSchema.safeParse(value);
      if (!parsed.success) return;
      const { items, turn } = parsed.data;
      for (const { id, type, text } of items) if (type === "assistant_message" && text?.trim()) said.set(id, text.trim());
      if (turn === null || !OVER.has(turn)) return;
      const answer = [...said.values()].at(-1);
      finish(() => (answer ? resolve(answer) : reject(new Error("It had nothing to say. Look at it in T3 Code."))));
    });
  });
}
