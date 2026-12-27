import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { pictureAddress, showPicture, type Activity, type Agent, type AgentId, type AgentState, type AgentTalk, type Hiccup, type Report, type Step, type Steps, type Utterance, type Voice, type WorkKind } from "@office/core";
import type { AgentSource, AgentSourceListener } from "../../agents/agentSource.ts";
import { asPicture, type Picture } from "../../agents/picture.ts";
import { workOfCommand } from "../../agents/workOfCommand.ts";
import { Topic } from "../../shared/topic.ts";
import type { Scene } from "./scene.ts";

const LETTERS_PER_STEP = 14;
const STEP_MS = 90;
const KEEP_STEPS = 12;
const SECONDS_PER_STEP = 11;

interface Member {
  agent: Agent;
  utterances: Utterance[];
  now: Activity | null;
  /** What it did, for the place it works at. */
  work: Step[];
  steps: Steps | null;
  hiccups: Hiccup[];
  /** Counts up whenever it gets something new to do, so an old plan stops. */
  plan: number;
}

/** A team of actors playing a scene, as a source of agents. */
export class PretendTeam implements AgentSource {
  readonly id: string;
  readonly place: string;
  readonly label: string;
  readonly #scene: Scene;
  readonly #members = new Map<AgentId, Member>();
  readonly #spoke = new Topic<AgentId>();
  readonly #timers = new Set<NodeJS.Timeout>();
  #listener: AgentSourceListener | null = null;
  #count = 0;

  constructor(id: string, place: string, scene: Scene) {
    this.id = id;
    this.place = place;
    this.label = `the pretend team on ${place}`;
    this.#scene = scene;
  }

  start(listener: AgentSourceListener): void {
    this.#listener = listener;
    listener.projects(this.#scene.projects.map((project) => ({ ...project, source: this.id })));
    listener.models(this.#scene.models.map((model) => ({ ...model, source: this.id })));
    this.#scene.play(this);
    listener.replaced([...this.#members.values()].map(({ agent }) => agent));
    listener.status({ state: "connected", problem: null, needsConnecting: false });
  }

  stop(): void {
    for (const timer of this.#timers) clearTimeout(timer);
    this.#timers.clear();
  }

  follow(id: AgentId, onTalk: (talk: AgentTalk) => void): () => void {
    const tell = () => {
      const { utterances, now, work } = this.#member(id);
      onTalk({ agentId: id, utterances: [...utterances], now, steps: work.slice(-KEEP_STEPS) });
    };
    tell();
    return this.#spoke.subscribe((speaker) => {
      if (speaker === id) tell();
    });
  }

  async finalReply(id: AgentId): Promise<{ text: string; at: string } | null> {
    const last = this.#member(id).utterances.findLast(({ from }) => from === id);
    return last ? { text: last.text, at: last.at } : null;
  }

  async report(id: AgentId): Promise<Report> {
    const { agent, utterances, now, steps, hiccups } = this.#member(id);
    const isBusy = agent.state === "working" || agent.state === "waiting";
    const orders = utterances.filter(({ from }) => from === "you");
    return {
      agentId: id,
      task: orders.at(-1)?.text ?? null,
      startedAt: agent.createdAt,
      endedAt: isBusy ? null : agent.since,
      steps,
      now,
      lastWords: utterances.findLast(({ from }) => from === id)?.text ?? null,
      hiccups,
      earlier: agent.model === "pretend/small" ? [12, 15, 21] : [],
    };
  }

  async branches(projectId: string): Promise<string[]> {
    return this.#scene.branches[projectId] ?? [];
  }

  async picture(file: string): Promise<Picture | null> {
    return this.#scene.pictures.includes(file) ? asPicture(await readFile(join(import.meta.dirname, "pictures", file))) : null;
  }

  // What the scene and the commands can make people do.

  /** To put in what somebody says. */
  show(name: string, file: string): string {
    return showPicture(name, pictureAddress(this.id, file));
  }

  hire(who: { name: string; projectId: string; model?: string | null; leadId?: AgentId; state?: AgentState; hoursAgo?: number; signedOff?: boolean }): AgentId {
    const id = `${this.id}:${++this.#count}`;
    const project = this.#scene.projects.find((known) => known.id === who.projectId);
    const at = new Date(Date.now() - (who.hoursAgo ?? 0) * 3_600_000).toISOString();
    const agent: Agent = {
      id,
      source: this.id,
      name: who.name,
      leadId: who.leadId ?? null,
      projectId: who.projectId,
      project: project?.name ?? null,
      model: who.model ?? project?.usualModel ?? null,
      state: who.state ?? "working",
      since: at,
      createdAt: at,
      signedOffAt: who.signedOff ? at : null,
      hidden: false,
      reachable: who.leadId === undefined,
      url: null,
    };
    this.#members.set(id, { agent, utterances: [], now: null, work: [], steps: null, hiccups: [], plan: 0 });
    this.#listener?.changed(agent);
    return id;
  }

  become(id: AgentId, state: AgentState): void {
    if (state !== "working") this.busyWith(id, null);
    this.change(id, { state, since: new Date().toISOString() });
  }

  busyWith(id: AgentId, now: Omit<Activity, "at"> | null): void {
    const at = new Date().toISOString();
    const member = this.#member(id);
    member.now = now && { ...now, at };
    const work = now && workOf(now);
    if (work) member.work.push({ work, at });
    this.#spoke.publish(id);
  }

  /** One after another and then from the start, until something else comes up. */
  keepAt(id: AgentId, activities: readonly Omit<Activity, "at">[], turn = 0): void {
    this.busyWith(id, activities[turn % activities.length]!);
    this.later(id, SECONDS_PER_STEP, () => {
      if (this.#member(id).agent.state === "working") this.keepAt(id, activities, turn + 1);
    });
  }

  /** How far it is on its to-do list. */
  getTo(id: AgentId, done: number, all: number): void {
    this.#member(id).steps = { done, all };
  }

  stumble(id: AgentId, hiccup: Hiccup): void {
    this.#member(id).hiccups.push(hiccup);
  }

  /** What it only mentions on the way to its answer folds away. */
  say(from: Voice, to: Voice, text: string, { isOnTheWay = false } = {}): void {
    const heardBy = this.#members.has(from) ? from : to;
    this.#member(heardBy).utterances.push({ id: `said-${++this.#count}`, at: new Date().toISOString(), from, to, text, streaming: false, isOnTheWay });
    this.#spoke.publish(heardBy);
  }

  /** Says it a few letters at a time, the way a model writes. */
  speak(from: AgentId, to: Voice, text: string, whenDone: () => void = () => {}): void {
    this.say(from, to, "");
    const said = this.#member(from).utterances.at(-1)!;
    const write = (length: number) => {
      said.text = text.slice(0, length);
      said.streaming = length < text.length;
      this.#spoke.publish(from);
      if (said.streaming) this.#after(STEP_MS, () => write(length + LETTERS_PER_STEP));
      else whenDone();
    };
    write(LETTERS_PER_STEP);
  }

  /** Skipped if the agent was given something else to do in the meantime. */
  later(id: AgentId, seconds: number, action: () => void): void {
    const { plan } = this.#member(id);
    this.#after(seconds * 1000, () => {
      if (this.#member(id).plan === plan) action();
    });
  }

  /** Drops whatever it was doing, works for a moment and reports. */
  putToWork(id: AgentId, report: string): void {
    this.#member(id).plan++;
    this.change(id, { signedOffAt: null });
    this.become(id, "working");
    this.busyWith(id, { kind: "command", label: "npm test" });
    this.later(id, 8, () => this.speak(id, "you", report, () => this.become(id, "finished")));
  }

  change(id: AgentId, change: Partial<Agent>): void {
    const member = this.#member(id);
    member.agent = { ...member.agent, ...change };
    this.#listener?.changed(member.agent);
  }

  #after(ms: number, action: () => void): void {
    const timer = setTimeout(() => {
      this.#timers.delete(timer);
      action();
    }, ms);
    this.#timers.add(timer);
  }

  #member(id: AgentId): Member {
    const member = this.#members.get(id);
    if (!member) throw new Error("That agent is gone.");
    return member;
  }
}

function workOf({ kind, label }: Omit<Activity, "at">): WorkKind | null {
  if (kind === "command") return workOfCommand(label);
  return kind === "search" ? "research" : kind === "edit" ? "build" : null;
}
