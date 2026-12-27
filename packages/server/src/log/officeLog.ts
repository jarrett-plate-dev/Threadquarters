import type { Agent, AgentId, LogEntry, LogPage } from "@office/core";
import type { DatabaseSync } from "node:sqlite";
import { addColumn } from "../shared/addColumn.ts";
import { Topic } from "../shared/topic.ts";

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS log (
    seq INTEGER PRIMARY KEY AUTOINCREMENT,
    at TEXT NOT NULL,
    recorded_at TEXT NOT NULL,
    who TEXT NOT NULL CHECK (who IN ('you', 'agent', 'office')),
    agent_id TEXT,
    agent_name TEXT,
    text TEXT NOT NULL,
    -- The agent as it was after a roster change, 'null' once it is gone, NULL on other lines.
    snapshot TEXT
  ) STRICT;
  CREATE INDEX IF NOT EXISTS log_by_agent ON log (agent_id, seq);
  CREATE TRIGGER IF NOT EXISTS log_never_changes BEFORE UPDATE ON log
    BEGIN SELECT RAISE(ABORT, 'The office log can only be added to.'); END;
  CREATE TRIGGER IF NOT EXISTS log_never_shrinks BEFORE DELETE ON log
    BEGIN SELECT RAISE(ABORT, 'The office log can only be added to.'); END;
`;

const PAGE_SIZE = 100;
const COLUMNS = `seq, at, recorded_at AS recordedAt, who, source, agent_id AS agentId, agent_name AS agentName, text`;

/** What a line is about: an agent, or a team as a whole. */
type Subject = Pick<Agent, "source"> & Partial<Pick<Agent, "id" | "name">>;

/** Who did what and when, for good. The database itself refuses to change or delete a line. */
export class OfficeLog {
  readonly added = new Topic<LogEntry>();
  readonly #database: DatabaseSync;

  constructor(database: DatabaseSync) {
    database.exec(SCHEMA);
    addColumn(database, "log", "source", "TEXT");
    this.#database = database;
  }

  /** A change in an agent's situation. */
  write(line: { at: string; who: "agent" | "office"; text: string; agent: Agent }): void {
    this.#insert(line, line.agent, JSON.stringify(line.agent));
  }

  writeGone(agent: Agent, text: string): void {
    this.#insert({ who: "office", text }, agent, "null");
  }

  writeYou(text: string, about: Subject | null = null): void {
    this.#insert({ who: "you", text }, about, null);
  }

  writeOffice(text: string, about: Subject | null = null): void {
    this.#insert({ who: "office", text }, about, null);
  }

  page(before: number | null = null, agentId: AgentId | null = null): LogPage {
    const rows = this.#database
      .prepare(`SELECT ${COLUMNS} FROM log WHERE seq < ? AND (? IS NULL OR agent_id = ?) ORDER BY seq DESC LIMIT ?`)
      .all(before ?? Number.MAX_SAFE_INTEGER, agentId, agentId, PAGE_SIZE + 1) as unknown as LogEntry[];
    return { entries: rows.slice(0, PAGE_SIZE).map((row) => ({ ...row })), hasOlder: rows.length > PAGE_SIZE };
  }

  lastKnownAgents(): Agent[] {
    const rows = this.#database
      .prepare(`SELECT snapshot FROM log WHERE seq IN (SELECT max(seq) FROM log WHERE snapshot IS NOT NULL GROUP BY agent_id)`)
      .all() as { snapshot: string }[];
    return rows.map((row) => JSON.parse(row.snapshot) as Agent | null).filter((agent) => agent !== null);
  }

  #insert(line: { at?: string; who: LogEntry["who"]; text: string }, about: Subject | null, snapshot: string | null): void {
    const recordedAt = new Date().toISOString();
    const row = this.#database
      .prepare(
        `INSERT INTO log (at, recorded_at, who, source, agent_id, agent_name, text, snapshot) VALUES (?, ?, ?, ?, ?, ?, ?, ?) RETURNING ${COLUMNS}`,
      )
      .get(line.at ?? recordedAt, recordedAt, line.who, about?.source ?? null, about?.id ?? null, about?.name ?? null, line.text, snapshot);
    this.added.publish({ ...(row as unknown as LogEntry) });
  }
}
