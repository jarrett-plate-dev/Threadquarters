import type { AgentId, AgentTalk, Report } from "@office/core";
import type { AgentSource, AgentSourceListener } from "../../agents/agentSource.ts";
import type { Picture } from "../../agents/picture.ts";
import { AtMostEvery } from "../../shared/atMostEvery.ts";
import type { Album } from "./album.ts";
import type { ModelCatalog } from "./modelCatalog.ts";
import type { T3Connection } from "./t3Connection.ts";
import type { ThreadBook } from "./threadBook.ts";
import { toReport } from "./translateReport.ts";
import { toTalk, type ThreadContents } from "./translateTalk.ts";
import { threadIdOf } from "./translateThread.ts";
import {
  branchesSchema,
  configItemSchema,
  recentItemsSchema,
  shellItemSchema,
  threadHistorySchema,
  threadItemSchema,
  turnItemSchema,
  turnSchema,
  type T3TurnItem,
} from "./wire.ts";

const SNOOZE_CHECK_MS = 30_000;
const REPLY_LIMIT_MS = 20_000;
/** While somebody writes, T3 has news for every few letters. */
const TELL_EVERY_MS = 150;
const MOST_BRANCHES = 200;
const CANT_READ = "T3 Code changed its live feed and the office can't read it. sources/t3/wire.ts needs an update.";

/** Somebody we hear live. However many in the office want to know, T3 sends it once. */
interface Followed {
  listeners: Set<(talk: AgentTalk) => void>;
  latest: AgentTalk | null;
  stop: () => void;
}

/** One T3 Code as a source of agents: everything the office reads from it. */
export class T3Source implements AgentSource {
  readonly id: string;
  readonly place: string;
  readonly label: string;
  readonly #connection: T3Connection;
  readonly #book: ThreadBook;
  readonly #models: ModelCatalog;
  readonly #album: Album;
  readonly #followed = new Map<AgentId, Followed>();
  #snoozeCheck: NodeJS.Timeout | null = null;

  constructor(team: Pick<AgentSource, "id" | "place" | "label">, connection: T3Connection, book: ThreadBook, models: ModelCatalog, album: Album) {
    this.id = team.id;
    this.place = team.place;
    this.label = team.label;
    this.#connection = connection;
    this.#book = book;
    this.#models = models;
    this.#album = album;
  }

  start(listener: AgentSourceListener): void {
    this.#connection.status.subscribe((reach) => listener.status(reach));
    this.#connection.subscribe("orchestration.subscribeShell", {}, (value) => this.#hear(value, listener));
    this.#connection.subscribe("subscribeServerConfig", {}, (value) => this.#hearConfig(value, listener));
    // T3 has no event for a snooze that simply runs out.
    this.#snoozeCheck = setInterval(() => {
      if (this.#book.hasSnoozed()) listener.replaced(this.#book.agents());
    }, SNOOZE_CHECK_MS);
    this.#connection.start();
  }

  stop(): void {
    if (this.#snoozeCheck) clearInterval(this.#snoozeCheck);
    this.#connection.stop();
  }

  follow(id: AgentId, onTalk: (talk: AgentTalk) => void): () => void {
    const followed = this.#followed.get(id) ?? this.#startFollowing(id);
    // Two of them may use the same function.
    const listener = (talk: AgentTalk) => onTalk(talk);
    followed.listeners.add(listener);
    if (followed.latest) listener(followed.latest);
    return () => {
      followed.listeners.delete(listener);
      if (followed.listeners.size > 0 || this.#followed.get(id) !== followed) return;
      this.#followed.delete(id);
      followed.stop();
    };
  }

  #startFollowing(id: AgentId): Followed {
    let read: (() => ThreadContents) | null = null;
    const followed: Followed = { listeners: new Set(), latest: null, stop: () => {} };
    const tell = new AtMostEvery(TELL_EVERY_MS, () => {
      if (!read) return;
      const talk = toTalk(id, this.#book.parentOf(threadIdOf(id)), read(), this.#album);
      followed.latest = talk;
      for (const listener of [...followed.listeners]) listener(talk);
    });
    const stop = this.#followThread(id, (contents) => {
      read = contents;
      tell.ask();
    });
    followed.stop = () => {
      tell.stop();
      stop();
    };
    this.#followed.set(id, followed);
    return followed;
  }

  finalReply(id: AgentId): Promise<{ text: string; at: string } | null> {
    return new Promise((resolve, reject) => {
      const finish = () => {
        clearTimeout(timeout);
        stop();
      };
      const timeout = setTimeout(() => {
        finish();
        reject(new Error("T3 Code took too long to send the thread."));
      }, REPLY_LIMIT_MS);
      const stop = this.#followThread(id, (contents) => {
        finish();
        const reply = contents().items.findLast((item) => item.type === "assistant_message" && item.text);
        resolve(reply?.text ? { text: reply.text, at: reply.updatedAt } : null);
      });
    });
  }

  async report(id: AgentId): Promise<Report> {
    const threadId = threadIdOf(id);
    const read = (...fields: string[]) => this.#connection.call("orchestration.getThreadProjection", { threadId, fields });
    // Two questions, because T3 only sends all the turns when you don't ask for the items as well.
    const [history, recent] = await Promise.all([read("runs", "runtimeRequests", "plans"), read("turnItems")]);
    return toReport(id, threadHistorySchema.parse(history), recentItemsSchema.parse(recent).turnItems, this.#book.isBusy(threadId), new Date().toISOString());
  }

  async branches(projectId: string): Promise<string[]> {
    const payload = { cwd: this.#book.project(projectId).workspaceRoot, refKind: "local", limit: MOST_BRANCHES };
    const { refs } = branchesSchema.parse(await this.#connection.call("vcs.listRefs", payload));
    // Without a remote T3 doesn't know the main branch. Then the one you are on is the best guess.
    const likelihood = ({ isDefault, current }: (typeof refs)[number]) => (isDefault ? 2 : current ? 1 : 0);
    return refs.toSorted((a, b) => likelihood(b) - likelihood(a)).map(({ name }) => name);
  }

  picture(id: string): Promise<Picture | null> {
    return this.#album.open(id);
  }

  /** Calls back once it has the whole thread, and then on each change. */
  #followThread(id: AgentId, onChange: (contents: () => ThreadContents) => void): () => void {
    const items = new Map<string, T3TurnItem>();
    const turns = new Map<string, string>();
    const contents = (): ThreadContents => ({
      items: [...items.values()],
      completedTurns: new Set([...turns].filter(([, status]) => status === "completed").map(([turn]) => turn)),
    });
    const payload = { threadId: threadIdOf(id), acceptBoundedSnapshot: true };
    return this.#connection.subscribe("orchestration.subscribeThread", payload, (value) => {
      const parsed = threadItemSchema.safeParse(value);
      if (!parsed.success) {
        if (kindOf(value) === "snapshot") console.error(`T3 sent a thread the office cannot read: ${parsed.error.message}`);
        return;
      }
      if (parsed.data.kind === "snapshot") {
        items.clear();
        turns.clear();
        for (const { item } of parsed.data.projection.visibleTurnItems) items.set(item.id, item);
        for (const { id, status } of parsed.data.projection.runs) turns.set(id, status);
      } else {
        const { type, payload } = parsed.data.event;
        const item = type === "turn-item.updated" ? turnItemSchema.safeParse(payload) : null;
        const turn = type === "run.updated" ? turnSchema.safeParse(payload) : null;
        if (item?.success) items.set(item.data.id, item.data);
        else if (turn?.success) turns.set(turn.data.id, turn.data.status);
        else return;
      }
      onChange(contents);
    });
  }

  #hear(value: unknown, listener: AgentSourceListener): void {
    const parsed = shellItemSchema.safeParse(value);
    if (!parsed.success) {
      // Kinds of news we don't know are fine. A thread we can't read means T3 changed its feed.
      const kind = kindOf(value);
      if (kind !== "snapshot" && kind !== "thread.updated") return;
      console.error(`T3 sent a ${kind} the office cannot read: ${parsed.error.message}`);
      listener.status({ state: "offline", problem: CANT_READ, needsConnecting: false });
      return;
    }
    for (const change of this.#book.apply(parsed.data)) {
      if (change.type === "projects") this.#tellProjects(listener);
      else if (change.type === "changed") listener.changed(change.agent);
      else if (change.type === "removed") listener.removed(change.id);
      else {
        this.#connection.confirm();
        listener.replaced(change.agents);
      }
    }
  }

  #hearConfig(value: unknown, listener: AgentSourceListener): void {
    const parsed = configItemSchema.safeParse(value);
    if (!parsed.success) {
      // Everything else in the office works without it. Starting an agent will say what is missing.
      if (typeOf(value) === "snapshot") console.error(`T3 sent settings the office cannot read: ${parsed.error.message}`);
      return;
    }
    this.#models.apply(parsed.data);
    listener.models(this.#models.models());
    this.#tellProjects(listener);
  }

  /** What a project's usual model is, depends on T3's settings too. */
  #tellProjects(listener: AgentSourceListener): void {
    listener.projects(
      this.#book.projects().map(({ id, title, workspaceRoot, defaultModelSelection }) => ({
        id,
        source: this.id,
        name: title,
        folder: workspaceRoot,
        usualModel: this.#models.usualModel(id, defaultModelSelection ?? null),
      })),
    );
  }
}

const kindOf = (value: unknown): unknown => (value as { kind?: unknown } | null)?.kind;
const typeOf = (value: unknown): unknown => (value as { type?: unknown } | null)?.type;
