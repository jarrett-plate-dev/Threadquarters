import { describe, expect, it } from "vitest";
import { ThreadBook } from "./threadBook.ts";
import { shellItemSchema, type ShellItem } from "./wire.ts";

/** The shape T3 Code 0.1.16 sends, cut down to what matters. */
const thread = (change: object = {}) => ({
  id: "1",
  creationSource: "user",
  projectId: "p",
  title: "Fix the form",
  lineage: { parentThreadId: null, relationshipToParent: null, rootThreadId: "1" },
  status: "idle",
  activityRunStatus: null,
  createdAt: "2026-12-24T10:00:00.000Z",
  updatedAt: "2026-12-24T10:05:00.000Z",
  ...change,
});
const project = { id: "p", title: "Web shop", workspaceRoot: "C:/shop" };
const read = (item: object): ShellItem => shellItemSchema.parse(item);
const snapshot = (threads: object[], extra: object = {}) => read({ kind: "snapshot", snapshot: { threads, projects: [project] }, ...extra });

const openBook = (...threads: object[]) => {
  const book = new ThreadBook("t3", () => "home");
  book.apply(snapshot(threads));
  return book;
};
const helper = (change: object = {}) =>
  thread({ id: "2", creationSource: "provider", lineage: { parentThreadId: "1", relationshipToParent: "subagent", rootThreadId: "1" }, ...change });

describe("T3 threads as agents", () => {
  it("sees that a provider's own helper is busy, though its status stays idle", () => {
    const [, busy] = openBook(thread(), helper({ activityRunStatus: "running" })).agents();
    expect(busy).toMatchObject({ leadId: "t3:1", state: "working", reachable: false, project: "Web shop" });
    const [, done] = openBook(thread(), helper()).agents();
    expect(done!.state).toBe("idle");
  });

  it("knows an open question from work, and finished from stopped", () => {
    const stateOf = (change: object) => openBook(thread(change)).agents()[0]!.state;
    expect(stateOf({ status: "running" })).toBe("working");
    expect(stateOf({ status: "running", pendingRuntimeRequest: { kind: "user_input", createdAt: "2026-12-24T10:04:00.000Z" } })).toBe("waiting");
    expect(stateOf({ status: "completed" })).toBe("finished");
    expect(stateOf({ status: "completed", pendingBackgroundTasks: [{}] })).toBe("working");
    expect(stateOf({ status: "failed" })).toBe("failed");
    expect(stateOf({ status: "interrupted" })).toBe("idle");
  });

  it("keeps everybody when a follow-up snapshot only brings project news", () => {
    const book = openBook(thread());
    const changes = book.apply(snapshot([], { resolvedRepositoryIdentityRoots: ["C:/shop"] }));
    expect(changes.map(({ type }) => type)).toEqual(["projects"]);
    expect(book.agents()).toHaveLength(1);
  });

  it("isn't confused by the two halves of archiving, in either order", () => {
    const archived = read({ kind: "thread.updated", location: "archive", thread: thread({ archivedAt: "2026-12-24T11:00:00.000Z" }) });
    const book = openBook(thread());
    book.apply(archived);
    expect(book.apply(read({ kind: "thread.removed", location: "active", threadId: "1" }))).toEqual([]);
    expect(book.agents()).toMatchObject([{ hidden: true }]);
  });

  it("hides side chats, and snoozed threads until they are due", () => {
    const lineage = { parentThreadId: "1", relationshipToParent: "fork", rootThreadId: "1", sideChat: true };
    expect(openBook(thread({ lineage })).agents()).toEqual([]);
    expect(openBook(thread({ snoozedUntil: "2999-01-01T00:00:00.000Z" })).agents()[0]!.hidden).toBe(true);
    expect(openBook(thread({ snoozedUntil: "2020-01-01T00:00:00.000Z" })).agents()[0]!.hidden).toBe(false);
  });
});
