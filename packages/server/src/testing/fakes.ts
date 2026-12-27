/** Stand-ins for a real tool, for tests. */
import type { Agent, AgentId, AgentTalk, Project, Report } from "@office/core";
import type { AgentCommands, Task } from "../agents/agentCommands.ts";
import type { AgentSource, AgentSourceListener } from "../agents/agentSource.ts";
import type { Picture } from "../agents/picture.ts";

export const PROJECT: Project = { id: "shop", source: "fake", name: "Web shop", folder: "C:/shop", usualModel: null };

export function anAgent(change: Partial<Agent> = {}): Agent {
  return {
    id: "t:1",
    source: "fake",
    name: "Fix the form",
    leadId: null,
    projectId: PROJECT.id,
    project: PROJECT.name,
    model: null,
    state: "working",
    since: "2026-12-24T10:00:00.000Z",
    createdAt: "2026-12-24T10:00:00.000Z",
    signedOffAt: null,
    hidden: false,
    reachable: true,
    url: null,
    ...change,
  };
}

export function aReport(change: Partial<Report> = {}): Report {
  return {
    agentId: "t:1",
    task: "Fix the form",
    startedAt: "2026-12-24T10:00:00.000Z",
    endedAt: null,
    steps: null,
    now: null,
    lastWords: null,
    hiccups: [],
    earlier: [],
    ...change,
  };
}

/** Says whatever the test makes it say. */
export class FakeSource implements AgentSource {
  readonly id: string;
  readonly place = "Desk";
  readonly label = "Fake tool";
  readonly replies = new Map<AgentId, string>();
  readonly #followers = new Map<AgentId, (talk: AgentTalk) => void>();
  tell!: AgentSourceListener;

  constructor(id = "fake") {
    this.id = id;
  }

  start(listener: AgentSourceListener): void {
    this.tell = listener;
  }

  stop(): void {}

  follow(id: AgentId, onTalk: (talk: AgentTalk) => void): () => void {
    this.#followers.set(id, onTalk);
    return () => this.#followers.delete(id);
  }

  /** Whom somebody is listening to right now. */
  get followed(): AgentId[] {
    return [...this.#followers.keys()];
  }

  speak(talk: AgentTalk): void {
    this.#followers.get(talk.agentId)?.(talk);
  }

  async finalReply(id: AgentId): Promise<{ text: string; at: string } | null> {
    const text = this.replies.get(id);
    return text === undefined ? null : { text, at: "2026-12-24T11:00:00.000Z" };
  }

  async report(id: AgentId): Promise<Report> {
    return aReport({ agentId: id });
  }

  async branches(): Promise<string[]> {
    return [];
  }

  async picture(_id: string): Promise<Picture | null> {
    return null;
  }
}

/** Writes down what it was asked to do. */
export class FakeCommands implements AgentCommands {
  readonly done: string[] = [];
  readonly asides = new Map<AgentId, { text: string; resolve(answer: string): void; reject(problem: Error): void }>();
  problem: string | null = null;

  async ask(id: AgentId, text: string): Promise<void> {
    this.#note(`ask ${id}: ${text}`);
  }

  /** Doesn't answer until the test does. */
  askAside(id: AgentId, text: string): Promise<string> {
    this.#note(`ask aside ${id}`);
    return new Promise((resolve, reject) => this.asides.set(id, { text, resolve, reject }));
  }

  async start({ projectId, text, order }: Task): Promise<AgentId> {
    const place = order.worktree ? ` in a worktree from ${order.worktree.from}` : "";
    this.#note(`start ${projectId}${order.model ? ` with ${order.model}` : ""}${place}: ${text}`);
    return "t:new";
  }

  async signOff(id: AgentId): Promise<void> {
    this.#note(`sign off ${id}`);
  }

  async reopen(id: AgentId): Promise<void> {
    this.#note(`reopen ${id}`);
  }

  async archive(id: AgentId): Promise<void> {
    this.#note(`archive ${id}`);
  }

  #note(what: string): void {
    if (this.problem !== null) throw new Error(this.problem);
    this.done.push(what);
  }
}
