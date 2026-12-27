import type { Recommendation, Verdict } from "@office/core";
import type { DatabaseSync } from "node:sqlite";
import { addColumn } from "../shared/addColumn.ts";

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS recommendation (
    id TEXT PRIMARY KEY,
    text TEXT NOT NULL,
    agent_id TEXT NOT NULL,
    agent_name TEXT NOT NULL,
    project_id TEXT,
    project TEXT,
    at TEXT NOT NULL,
    verdict TEXT
  ) STRICT;
`;

const COLUMNS = `id, text, coalesce(source, ?) AS source, agent_id AS agentId, agent_name AS agentName, project_id AS projectId, project, at, verdict`;

export class RecommendationStore {
  readonly #database: DatabaseSync;
  readonly #firstTeam: string;

  /** What was filed when there was only one team is from that one. */
  constructor(database: DatabaseSync, firstTeam: string) {
    database.exec(SCHEMA);
    addColumn(database, "recommendation", "source", "TEXT");
    this.#database = database;
    this.#firstTeam = firstTeam;
  }

  /** False when this one was filed before, whatever you decided about it. */
  add(recommendation: Recommendation): boolean {
    const { id, text, source, agentId, agentName, projectId, project, at } = recommendation;
    const { changes } = this.#database
      .prepare(
        `INSERT INTO recommendation (id, text, source, agent_id, agent_name, project_id, project, at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT DO NOTHING`,
      )
      .run(id, text, source, agentId, agentName, projectId, project, at);
    return changes > 0;
  }

  open(): Recommendation[] {
    const rows = this.#database
      .prepare(`SELECT ${COLUMNS} FROM recommendation WHERE verdict IS NULL ORDER BY at DESC, rowid`)
      .all(this.#firstTeam) as unknown as Recommendation[];
    return rows.map((row) => ({ ...row }));
  }

  setVerdict(id: string, verdict: Verdict): void {
    this.#database.prepare(`UPDATE recommendation SET verdict = ? WHERE id = ?`).run(verdict, id);
  }
}
