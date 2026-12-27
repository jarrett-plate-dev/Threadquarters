import { isInOffice, type Agent, type AgentId, type Half, type Model, type Project, type SourceStatus } from "@office/core";
import { isDeepStrictEqual } from "node:util";
import type { OfficeLog } from "../log/officeLog.ts";
import { Topic } from "../shared/topic.ts";
import type { AgentSource, Reach } from "./agentSource.ts";
import { describeChange } from "./rosterChanges.ts";

/**
 * Every agent the tools know, and who is in the room right now.
 *
 * The log is part of the roster, not a side effect of it: a change is written down before anyone
 * hears about it, and after a restart the roster starts from the log. So whatever happened while
 * the office was closed shows up as a difference and is written down too.
 */
export class Roster {
  readonly arrivedOrChanged = new Topic<Agent>();
  readonly left = new Topic<AgentId>();
  /** Any news about any agent, in the room or not. `before` is missing the first time. */
  readonly updated = new Topic<{ before: Agent | undefined; after: Agent }>();
  readonly projectsChanged = new Topic<Project[]>();
  readonly modelsChanged = new Topic<Model[]>();
  readonly statusChanged = new Topic<SourceStatus>();

  readonly #sources = new Map<string, AgentSource>();
  readonly #halves = new Map<string, Half>();
  readonly #log: OfficeLog;
  readonly #known: Map<AgentId, Agent>;
  readonly #present = new Map<AgentId, Agent>();
  readonly #projects = new Map<string, Project[]>();
  readonly #models = new Map<string, Model[]>();
  readonly #status = new Map<string, SourceStatus>();

  constructor(log: OfficeLog) {
    this.#log = log;
    this.#known = new Map(log.lastKnownAgents().map((agent) => [agent.id, agent]));
  }

  /** From now on this tool's agents are on the list, and in that half of the room. */
  follow(source: AgentSource, half: Half): void {
    this.#sources.set(source.id, source);
    this.#halves.set(source.id, half);
    this.#setReach(source, { state: "connecting", problem: null, needsConnecting: false });
    source.start({
      replaced: (agents) => this.#replace(source, agents),
      changed: (agent) => {
        this.#take(agent);
        this.#updateRoom();
      },
      removed: (id) => {
        this.#drop(id, source.label);
        this.#updateRoom();
      },
      projects: (projects) => {
        this.#projects.set(source.id, projects);
        this.projectsChanged.publish(this.projects());
      },
      models: (models) => {
        this.#models.set(source.id, models);
        this.modelsChanged.publish(this.models());
      },
      status: (reach) => this.#setReach(source, reach),
    });
  }

  stop(): void {
    for (const source of this.#sources.values()) source.stop();
  }

  find(id: AgentId): Agent | undefined {
    return this.#known.get(id);
  }

  everyone(): Agent[] {
    return [...this.#known.values()];
  }

  inTheRoom(): Agent[] {
    return [...this.#present.values()];
  }

  projects(): Project[] {
    return [...this.#projects.values()].flat();
  }

  models(): Model[] {
    return [...this.#models.values()].flat();
  }

  statuses(): SourceStatus[] {
    return [...this.#status.values()];
  }

  source(id: string): AgentSource | undefined {
    return this.#sources.get(id);
  }

  sourceOf(id: AgentId): AgentSource | undefined {
    const agent = this.#known.get(id);
    return agent && this.source(agent.source);
  }

  #replace(source: AgentSource, agents: Agent[]): void {
    const listed = new Set(agents.map((agent) => agent.id));
    for (const known of this.everyone()) {
      if (known.source === source.id && !listed.has(known.id)) this.#drop(known.id, source.label);
    }
    // Leads first, so a helper's first line in the log can name the lead.
    for (const agent of agents.toSorted((a, b) => Number(a.leadId !== null) - Number(b.leadId !== null))) this.#take(agent);
    this.#updateRoom();
  }

  #take(after: Agent): void {
    const before = this.#known.get(after.id);
    if (isDeepStrictEqual(before, after)) return;
    const leadName = after.leadId === null ? undefined : this.#known.get(after.leadId)?.name;
    for (const change of describeChange(before, after, leadName, new Date().toISOString())) {
      this.#log.write({ ...change, agent: after });
    }
    this.#known.set(after.id, after);
    this.updated.publish({ before, after });
  }

  #drop(id: AgentId, label: string): void {
    const agent = this.#known.get(id);
    if (!agent) return;
    this.#log.writeGone(agent, `is no longer listed in ${label}`);
    this.#known.delete(id);
  }

  /** One agent can change who else is in the room (a lead leaving takes the helpers along), so look at everyone. */
  #updateRoom(): void {
    const find = (id: AgentId) => this.#known.get(id);
    for (const id of [...this.#present.keys()]) {
      const agent = find(id);
      if (agent && isInOffice(agent, find)) continue;
      this.#present.delete(id);
      this.left.publish(id);
    }
    for (const agent of this.#known.values()) {
      if (!isInOffice(agent, find) || isDeepStrictEqual(agent, this.#present.get(agent.id))) continue;
      this.#present.set(agent.id, agent);
      this.arrivedOrChanged.publish(agent);
    }
  }

  #setReach({ id, place, label }: AgentSource, reach: Reach): void {
    const before = this.#status.get(id);
    const status = { source: id, place, label, half: this.#halves.get(id)!, ...reach };
    if (isDeepStrictEqual(before, status)) return;
    this.#status.set(id, status);
    // Gaps in what we saw belong in the log as much as what we saw.
    if (status.state === "connected") this.#log.writeOffice(`Connected to ${label}`, { source: id });
    else if (before?.state === "connected") this.#log.writeOffice(`Lost ${label}. Later changes are filled in once it is back`, { source: id });
    this.statusChanged.publish(status);
  }
}
