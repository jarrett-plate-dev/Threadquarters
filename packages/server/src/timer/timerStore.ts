import type { FocusSpell, Timer } from "@office/core";
import type { DatabaseSync } from "node:sqlite";

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS timer (
    -- There is only one.
    id INTEGER PRIMARY KEY CHECK (id = 1),
    kind TEXT NOT NULL,
    about TEXT,
    started_at TEXT NOT NULL,
    ends_at TEXT NOT NULL,
    is_over INTEGER NOT NULL
  ) STRICT;
  CREATE TABLE IF NOT EXISTS focus_spell (ended_at TEXT NOT NULL, minutes INTEGER NOT NULL) STRICT;
`;

export class TimerStore {
  readonly #database: DatabaseSync;

  constructor(database: DatabaseSync) {
    database.exec(SCHEMA);
    this.#database = database;
  }

  timer(): Timer | null {
    const row = this.#database.prepare(`SELECT kind, about, started_at AS startedAt, ends_at AS endsAt, is_over AS isOver FROM timer`).get();
    return row ? ({ ...row, isOver: row["isOver"] === 1 } as Timer) : null;
  }

  set({ kind, about, startedAt, endsAt, isOver }: Timer): void {
    this.#database
      .prepare(`INSERT OR REPLACE INTO timer (id, kind, about, started_at, ends_at, is_over) VALUES (1, ?, ?, ?, ?, ?)`)
      .run(kind, about, startedAt, endsAt, isOver ? 1 : 0);
  }

  clear(): void {
    this.#database.exec(`DELETE FROM timer`);
  }

  addSpell({ endedAt, minutes }: FocusSpell): void {
    this.#database.prepare(`INSERT INTO focus_spell (ended_at, minutes) VALUES (?, ?)`).run(endedAt, minutes);
  }

  spellsSince(at: string): FocusSpell[] {
    const rows = this.#database.prepare(`SELECT ended_at AS endedAt, minutes FROM focus_spell WHERE ended_at >= ? ORDER BY ended_at`).all(at) as unknown as FocusSpell[];
    return rows.map((row) => ({ ...row }));
  }
}
