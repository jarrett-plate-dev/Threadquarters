import { randomUUID } from "node:crypto";
import type { T3Connection } from "./t3Connection.ts";
import type { ThreadCommand } from "./wire.ts";

/** Leaves out the id every command needs, whatever kind it is. */
type Unnumbered<Command> = Command extends unknown ? Omit<Command, "commandId"> : never;

export const BY_YOU = { createdBy: "user", creationSource: "web" } as const;

/** Tells T3 to do something with a thread. */
export async function dispatch(connection: T3Connection, command: Unnumbered<ThreadCommand>): Promise<void> {
  await connection.call("orchestration.dispatchCommand", { ...command, commandId: randomUUID() });
}

/** The same as when you type in T3 Code itself: a busy agent picks it up along the way, and one that has stopped goes on with it. */
export const aMessage = (threadId: string, text: string) =>
  ({
    type: "message.dispatch",
    threadId,
    messageId: randomUUID(),
    text,
    attachments: [],
    dispatchMode: { type: "start_immediately" },
    deliveryIntent: "steer",
    ...BY_YOU,
  }) satisfies Unnumbered<ThreadCommand>;
