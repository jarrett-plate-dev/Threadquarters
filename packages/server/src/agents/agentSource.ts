import type { Agent, AgentId, AgentTalk, Model, Project, Report, SourceStatus } from "@office/core";
import type { Picture } from "./picture.ts";

/**
 * A tool that runs agents on one computer, seen from the office: what it tells us. T3 Code is the
 * first. Another one is a new folder under sources/ that implements this, plus a line in main.ts.
 */
export interface AgentSource {
  readonly id: string;
  /** What it says on the team's door: "Mac". */
  readonly place: string;
  /** The tool in full: "T3 Code on Mac". */
  readonly label: string;
  start(listener: AgentSourceListener): void;
  stop(): void;
  /** Hear one agent live until the returned function is called. */
  follow(id: AgentId, onTalk: (talk: AgentTalk) => void): () => void;
  /** The last thing it said, or null if it never spoke. */
  finalReply(id: AgentId): Promise<{ text: string; at: string } | null>;
  /** Where it stands with what you last asked for. */
  report(id: AgentId): Promise<Report>;
  /** Where a worktree can start, the likeliest branch first. Empty when the project isn't in git. */
  branches(projectId: string): Promise<string[]>;
  /** One that somebody showed in a conversation, by the id in its address. Null when nobody did. */
  picture(id: string): Promise<Picture | null>;
}

export type Reach = Pick<SourceStatus, "state" | "problem" | "needsConnecting">;

export interface AgentSourceListener {
  /** The complete list, sent after every (re)connection. */
  replaced(agents: Agent[]): void;
  changed(agent: Agent): void;
  removed(id: AgentId): void;
  projects(projects: Project[]): void;
  models(models: Model[]): void;
  status(reach: Reach): void;
}
