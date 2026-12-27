import { DatabaseSync } from "node:sqlite";
import { expect, it } from "vitest";
import { NoteStore } from "./noteStore.ts";

it("keeps notes from before there were offices and work orders", () => {
  const database = new DatabaseSync(":memory:");
  database.exec(`
    CREATE TABLE note (id TEXT PRIMARY KEY, text TEXT NOT NULL, project_id TEXT, created_at TEXT NOT NULL, done_at TEXT, started_as TEXT, archived_at TEXT) STRICT;
    INSERT INTO note (id, text, created_at) VALUES ('old', 'Sort by price', '2026-12-24T10:00:00.000Z');
  `);
  const order = { model: "large", effort: null, worktree: { from: "main", branch: "sorting" } };
  new NoteStore(database, "first").add({ source: "mac", text: "Later", projectId: null, order });

  expect(new NoteStore(database, "first").notes()).toMatchObject([
    { id: "old", source: "first", text: "Sort by price", order: { model: null, effort: null, worktree: null } },
    { source: "mac", text: "Later", order },
  ]);
});
