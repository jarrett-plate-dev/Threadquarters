import type { AgentId } from "@office/core";
import type { DatabaseSync } from "node:sqlite";

/** A turn of a lead, a job of a helper, or your approval of either. */
export type WageFor = "work" | "approval";

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS wage (
    agent TEXT NOT NULL,
    what TEXT NOT NULL,
    -- When the work was done that this paid for.
    done_at TEXT NOT NULL,
    PRIMARY KEY (agent, what)
  ) STRICT;
`;

/** Which work has been paid. So nothing pays twice: not when a tool says it again, nor when you take your approval back and give it once more. */
export class WageBook {
  readonly #database: DatabaseSync;

  constructor(database: DatabaseSync) {
    database.exec(SCHEMA);
    this.#database = database;
  }

  /** False when this work, or later work of theirs, was paid already. */
  enter(agent: AgentId, what: WageFor, doneAt: string): boolean {
    const { changes } = this.#database
      .prepare(`INSERT INTO wage (agent, what, done_at) VALUES (?, ?, ?) ON CONFLICT (agent, what) DO UPDATE SET done_at = excluded.done_at WHERE excluded.done_at > done_at`)
      .run(agent, what, doneAt);
    return Number(changes) > 0;
  }
}
