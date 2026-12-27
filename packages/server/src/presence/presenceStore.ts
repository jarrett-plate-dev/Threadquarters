import type { Away } from "@office/core";
import type { DatabaseSync } from "node:sqlite";

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS presence (
    -- There is only one of you.
    id INTEGER PRIMARY KEY CHECK (id = 1),
    last_seen TEXT NOT NULL,
    away_from TEXT,
    away_until TEXT
  ) STRICT;
`;

export interface Presence {
  lastSeen: string;
  away: Away | null;
}

export class PresenceStore {
  readonly #database: DatabaseSync;

  constructor(database: DatabaseSync) {
    database.exec(SCHEMA);
    this.#database = database;
  }

  /** Null before your first time in the office. */
  presence(): Presence | null {
    const row = this.#database.prepare(`SELECT last_seen, away_from, away_until FROM presence`).get() as Record<string, string | null> | undefined;
    if (!row) return null;
    const { away_from: from, away_until: until } = row;
    return { lastSeen: row["last_seen"]!, away: from && until ? { from, until } : null };
  }

  save({ lastSeen, away }: Presence): void {
    this.#database
      .prepare(`INSERT OR REPLACE INTO presence (id, last_seen, away_from, away_until) VALUES (1, ?, ?, ?)`)
      .run(lastSeen, away?.from ?? null, away?.until ?? null);
  }
}
