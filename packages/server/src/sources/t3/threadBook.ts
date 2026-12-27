import type { Agent, AgentId } from "@office/core";
import { agentIdOf, stateOf, toAgent } from "./translateThread.ts";
import type { ShellItem, T3Project, T3Thread } from "./wire.ts";

export type BookChange =
  | { type: "replaced"; agents: Agent[] }
  | { type: "changed"; agent: Agent }
  | { type: "removed"; id: AgentId }
  | { type: "projects" };

/** T3's thread list as last heard, turned into agents. No networking in here. */
export class ThreadBook {
  readonly #threads = new Map<string, { thread: T3Thread; location: "active" | "archive" }>();
  readonly #projects = new Map<string, T3Project>();
  readonly #source: string;
  readonly #environmentId: () => string | null;

  constructor(source: string, environmentId: () => string | null) {
    this.#source = source;
    this.#environmentId = environmentId;
  }

  apply(item: ShellItem): BookChange[] {
    switch (item.kind) {
      case "snapshot": {
        for (const project of item.snapshot.projects) this.#projects.set(project.id, project);
        if (item.resolvedRepositoryIdentityRoots) return [{ type: "projects" }];
        this.#threads.clear();
        for (const thread of item.snapshot.threads) this.#threads.set(thread.id, { thread, location: "active" });
        return [{ type: "projects" }, { type: "replaced", agents: this.agents() }];
      }
      case "thread.updated": {
        const { thread, location } = item;
        this.#threads.set(thread.id, { thread, location });
        const agent = this.#translate(thread.id);
        return agent ? [{ type: "changed", agent }] : [];
      }
      case "thread.removed":
        // Moving to the archive is an update there and a removal here, in either order.
        if (this.#threads.get(item.threadId)?.location !== item.location) return [];
        this.#threads.delete(item.threadId);
        return [{ type: "removed", id: agentIdOf(this.#source, item.threadId) }];
      case "project.updated":
        this.#projects.set(item.project.id, item.project);
        return [{ type: "projects" }, { type: "replaced", agents: this.agents() }];
      case "project.removed":
        this.#projects.delete(item.projectId);
        return [{ type: "projects" }];
    }
  }

  agents(): Agent[] {
    return [...this.#threads.keys()].flatMap((id) => this.#translate(id) ?? []);
  }

  projects(): T3Project[] {
    return [...this.#projects.values()].filter((project) => project.archivedAt == null);
  }

  project(id: string): T3Project {
    const project = this.#projects.get(id);
    if (!project) throw new Error("That project isn't there any more.");
    return project;
  }

  /** Waiting for words, not for a yes to a command. */
  isAsking(threadId: string): boolean {
    return this.#threads.get(threadId)?.thread.pendingRuntimeRequest?.kind === "user_input";
  }

  /** Also while something it started runs on in the background, or it waits for you. */
  isBusy(threadId: string): boolean {
    const thread = this.#threads.get(threadId)?.thread;
    return thread !== undefined && ["working", "waiting"].includes(stateOf(thread));
  }

  hasSnoozed(): boolean {
    return [...this.#threads.values()].some(({ thread }) => thread.snoozedUntil != null);
  }

  /** Who a helper reports to. Null for a lead. */
  parentOf(threadId: string): AgentId | null {
    const lineage = this.#threads.get(threadId)?.thread.lineage;
    return lineage?.relationshipToParent === "subagent" && lineage.parentThreadId ? agentIdOf(this.#source, lineage.parentThreadId) : null;
  }

  #translate(threadId: string): Agent | null {
    const entry = this.#threads.get(threadId);
    if (!entry) return null;
    const agent = toAgent(entry.thread, {
      source: this.#source,
      projectTitle: (id) => this.#projects.get(id)?.title ?? null,
      environmentId: this.#environmentId(),
      now: Date.now(),
    });
    return agent && entry.location === "archive" ? { ...agent, hidden: true } : agent;
  }
}
