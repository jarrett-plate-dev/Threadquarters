import type { AgentId, WorkOrder } from "@office/core";
import { randomUUID } from "node:crypto";
import type { AgentCommands, Task } from "../../agents/agentCommands.ts";
import { aMessage, BY_YOU, dispatch } from "./dispatch.ts";
import type { ModelCatalog } from "./modelCatalog.ts";
import { askInSideChat } from "./sideChat.ts";
import type { T3Connection } from "./t3Connection.ts";
import type { ThreadBook } from "./threadBook.ts";
import { agentIdOf, threadIdOf } from "./translateThread.ts";
import { launchedSchema, openQuestionsSchema, type LaunchOrder } from "./wire.ts";

const LONGEST_TITLE = 80;

/** Everything the office changes in one T3 Code, over the same line it listens on. */
export class T3Commands implements AgentCommands {
  readonly #source: string;
  readonly #connection: T3Connection;
  readonly #book: ThreadBook;
  readonly #models: ModelCatalog;

  constructor(source: string, connection: T3Connection, book: ThreadBook, models: ModelCatalog) {
    this.#source = source;
    this.#connection = connection;
    this.#book = book;
    this.#models = models;
  }

  async ask(id: AgentId, text: string): Promise<void> {
    const threadId = threadIdOf(id);
    if (this.#book.isAsking(threadId)) {
      const { requestId, questionId } = await this.#openQuestion(threadId);
      return dispatch(this.#connection, { type: "runtime-request.respond", threadId, requestId, answers: { [questionId]: text }, ...BY_YOU });
    }
    return dispatch(this.#connection, aMessage(threadId, text));
  }

  askAside(id: AgentId, text: string): Promise<string> {
    return askInSideChat(this.#connection, threadIdOf(id), text);
  }

  async start({ projectId, text, order }: Task): Promise<AgentId> {
    const project = this.#book.project(projectId);
    const { runtimeMode, startFromOrigin } = this.#models.settings(projectId);
    const launch: LaunchOrder = {
      commandId: randomUUID(),
      creationSource: "web",
      projectId,
      title: text.trim().split("\n", 1)[0]!.slice(0, LONGEST_TITLE),
      generateTitle: true,
      modelSelection: this.#models.choose(order, projectId, project.defaultModelSelection ?? null),
      runtimeMode,
      interactionMode: "default",
      workspaceStrategy: workspaceFor(order.worktree, startFromOrigin),
      initialMessage: { text, attachments: [] },
    };
    const { threadId } = launchedSchema.parse(await this.#connection.call("orchestration.launchThread", launch));
    return agentIdOf(this.#source, threadId);
  }

  signOff(id: AgentId): Promise<void> {
    return dispatch(this.#connection, { type: "thread.settle", threadId: threadIdOf(id) });
  }

  reopen(id: AgentId): Promise<void> {
    return dispatch(this.#connection, { type: "thread.unsettle", threadId: threadIdOf(id), reason: "user" });
  }

  archive(id: AgentId): Promise<void> {
    return dispatch(this.#connection, { type: "thread.archive", threadId: threadIdOf(id) });
  }

  async #openQuestion(threadId: string): Promise<{ requestId: string; questionId: string }> {
    const answer = await this.#connection.call("orchestration.getThreadProjection", { threadId, fields: ["runtimeRequests", "turnItems"] });
    const { runtimeRequests, turnItems } = openQuestionsSchema.parse(answer);
    const open = runtimeRequests.filter(({ kind, status }) => kind === "user_input" && status === "pending").map(({ id }) => id);
    const asked = turnItems.flatMap(({ requestId, questions }) => (requestId && open.includes(requestId) ? (questions ?? []).map(({ id }) => ({ requestId, questionId: id })) : []));
    if (asked.length === 0) throw new Error("The question was answered in the meantime. Try again.");
    if (asked.length > 1) throw new Error(`It is waiting for ${asked.length} answers at once. Give them in T3 Code.`);
    return asked[0]!;
  }
}

function workspaceFor(worktree: WorkOrder["worktree"], startFromOrigin: boolean): LaunchOrder["workspaceStrategy"] {
  if (worktree === null) return { type: "root" };
  const { from, branch } = worktree;
  return { type: "worktree", baseRef: from, startFromOrigin, ...(branch === null ? {} : { branch }) };
}
