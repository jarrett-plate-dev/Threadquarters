import { USUAL_ORDER, type AgentId, type Note, type Parking, type WorkOrder } from "@office/core";
import { randomUUID } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import { addColumn } from "../shared/addColumn.ts";

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS note (
    id TEXT PRIMARY KEY,
    text TEXT NOT NULL,
    project_id TEXT,
    created_at TEXT NOT NULL,
    done_at TEXT,
    -- Set when the note leaves the board: an agent took it on, or you archived it.
    started_as TEXT,
    archived_at TEXT
  ) STRICT;
  CREATE TABLE IF NOT EXISTS parking (agent_id TEXT PRIMARY KEY, since TEXT NOT NULL) STRICT;
`;

/** What the board has to remember by itself: your notes, and which agents you moved to the backlog. */
export class NoteStore {
  readonly #database: DatabaseSync;
  readonly #firstTeam: string;

  /** Notes from when there was only one team are for that one. */
  constructor(database: DatabaseSync, firstTeam: string) {
    database.exec(SCHEMA);
    addColumn(database, "note", "source", "TEXT");
    // The WorkOrder as JSON. NULL on notes from before you could choose.
    addColumn(database, "note", "work_order", "TEXT");
    this.#database = database;
    this.#firstTeam = firstTeam;
  }

  notes(): Note[] {
    const rows = this.#database
      .prepare(
        `SELECT id, coalesce(source, ?) AS source, text, project_id AS projectId, work_order AS "order", created_at AS createdAt, done_at AS doneAt
         FROM note WHERE started_as IS NULL AND archived_at IS NULL`,
      )
      .all(this.#firstTeam) as unknown as (Omit<Note, "order"> & { order: string | null })[];
    return rows.map((row) => ({ ...row, order: row.order === null ? USUAL_ORDER : (JSON.parse(row.order) as WorkOrder) }));
  }

  add(written: Pick<Note, "source" | "text" | "projectId" | "order">): Note {
    const note: Note = { ...written, id: randomUUID(), createdAt: new Date().toISOString(), doneAt: null };
    this.#database
      .prepare(`INSERT INTO note (id, source, text, project_id, work_order, created_at) VALUES (?, ?, ?, ?, ?, ?)`)
      .run(note.id, note.source, note.text, note.projectId, JSON.stringify(note.order), note.createdAt);
    return note;
  }

  setDone(id: string, doneAt: string | null): void {
    this.#database.prepare(`UPDATE note SET done_at = ? WHERE id = ?`).run(doneAt, id);
  }

  setStarted(id: string, agentId: AgentId): void {
    this.#database.prepare(`UPDATE note SET started_as = ? WHERE id = ?`).run(agentId, id);
  }

  archive(id: string): void {
    this.#database.prepare(`UPDATE note SET archived_at = ? WHERE id = ?`).run(new Date().toISOString(), id);
  }

  parkings(): Parking[] {
    const rows = this.#database.prepare(`SELECT agent_id AS agentId, since FROM parking`).all() as unknown as Parking[];
    return rows.map((row) => ({ ...row }));
  }

  park({ agentId, since }: Parking): void {
    this.#database.prepare(`INSERT INTO parking (agent_id, since) VALUES (?, ?) ON CONFLICT DO UPDATE SET since = excluded.since`).run(agentId, since);
  }

  unpark(agentId: AgentId): void {
    this.#database.prepare(`DELETE FROM parking WHERE agent_id = ?`).run(agentId);
  }
}
