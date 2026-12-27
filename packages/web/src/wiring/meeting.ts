import { computed, effect, signal, type ReadonlySignal } from "@preact/signals";
import type { AgentId, AgentState } from "@office/core";
import type { OfficeSocket } from "../link/officeSocket.ts";
import type { OfficeStore } from "../link/officeStore.ts";
import { inShort } from "../shared/reportWords.ts";
import type { OfficeSimulation } from "../simulation/officeSimulation.ts";
import { messageOf, type Meeting, type Reading, type Speech } from "../ui/office.ts";

const SPEAKING_SECONDS = 5;
/** For everybody who is still at work while you sit together. */
const READ_AGAIN_SECONDS = 20;

/** Whoever needs you has the word first. */
const TURNS: Record<AgentState, number> = { waiting: 0, failed: 1, finished: 2, working: 3, idle: 4 };

/** The meeting you called: who came, what is known about their work, and whose turn it is to speak. */
export class MeetingRoom implements Meeting {
  readonly people: ReadonlySignal<AgentId[]>;
  readonly #store: OfficeStore;
  readonly #socket: OfficeSocket;
  readonly #simulation: OfficeSimulation;
  readonly #guests = signal<AgentId[]>([]);
  readonly #readings = signal<ReadonlyMap<AgentId, Reading>>(new Map());
  readonly #speaking = signal<Speech | null>(null);
  /** Who still wants to say something. Without words of their own it is a summary of their report. */
  #toSpeak: { id: AgentId; answer: string | null }[] = [];
  #secondsToSpeak = 0;
  #secondsToRead = 0;

  constructor({ store, socket }: { store: OfficeStore; socket: OfficeSocket }, simulation: OfficeSimulation) {
    this.#store = store;
    this.#socket = socket;
    this.#simulation = simulation;
    this.people = computed(() => {
      const agents = this.#guests.value.flatMap((id) => store.agents.value.get(id) ?? []);
      return agents.sort((a, b) => TURNS[a.state] - TURNS[b.state] || a.since.localeCompare(b.since)).map(({ id }) => id);
    });
    this.#readWhatChanged();
    this.#hearAnswers();
  }

  get readings(): ReadonlySignal<ReadonlyMap<AgentId, Reading>> {
    return this.#readings;
  }

  get speaking(): ReadonlySignal<Speech | null> {
    return this.#speaking;
  }

  call = (source: string | null): void => {
    this.#simulation.callMeeting(source);
    this.#lookWhoIsHere();
    this.#toSpeak = this.people.value.map((id) => ({ id, answer: null }));
    this.#speaking.value = null;
  };

  end = (): void => {
    this.#simulation.endMeeting();
    this.#lookWhoIsHere();
  };

  /** Call after every step of the simulation. */
  update(seconds: number): void {
    this.#lookWhoIsHere();
    this.#secondsToRead -= seconds;
    if (this.#secondsToRead <= 0) {
      this.#secondsToRead = READ_AGAIN_SECONDS;
      for (const id of this.#guests.peek()) if (this.#store.agents.peek().get(id)?.state === "working") void this.#read(id);
    }
    this.#secondsToSpeak -= seconds;
    if (this.#secondsToSpeak <= 0) this.#giveTheWord();
  }

  #lookWhoIsHere(): void {
    const { guests } = this.#simulation;
    if (guests.join() === this.#guests.peek().join()) return;
    this.#guests.value = guests;
    if (guests.length > 0) return;
    this.#toSpeak = [];
    this.#speaking.value = null;
    this.#readings.value = new Map();
  }

  /** To the first one who sits already and whose report is in. */
  #giveTheWord(): void {
    const next = this.#toSpeak.find(({ id, answer }) => (answer !== null || this.#summaryOf(id) !== null) && this.#simulation.letReport(id));
    if (!next) {
      if (this.#speaking.peek() !== null) this.#speaking.value = null;
      return;
    }
    this.#toSpeak = this.#toSpeak.filter((other) => other !== next);
    this.#speaking.value = { agentId: next.id, words: next.answer ?? this.#summaryOf(next.id)! };
    this.#secondsToSpeak = SPEAKING_SECONDS;
  }

  #summaryOf(id: AgentId): string | null {
    const report = this.#readings.peek().get(id)?.report;
    const agent = this.#store.agents.peek().get(id);
    return report && agent ? inShort(report, agent, new Date().toISOString()) : null;
  }

  #readWhatChanged(): void {
    const readAt = new Map<AgentId, string>();
    effect(() => {
      const guests = this.#guests.value;
      const agents = this.#store.agents.value;
      for (const id of readAt.keys()) if (!guests.includes(id)) readAt.delete(id);
      for (const id of guests) {
        const { state, since } = agents.get(id) ?? {};
        const moment = `${state} ${since}`;
        if (readAt.get(id) === moment) continue;
        readAt.set(id, moment);
        void this.#read(id);
      }
    });
  }

  async #read(id: AgentId): Promise<void> {
    const before = this.#readings.peek().get(id)?.report ?? null;
    const reading: Reading = await this.#socket.readReport(id).then(
      (report) => ({ report, problem: null }),
      (error: unknown) => ({ report: before, problem: messageOf(error) }),
    );
    if (this.#guests.peek().includes(id)) this.#readings.value = new Map(this.#readings.peek()).set(id, reading);
  }

  /** Whoever answers you in their own words says that out loud as well. */
  #hearAnswers(): void {
    let heard = new Set<string>();
    effect(() => {
      const answers = this.#store.asides.value.flatMap(({ agentId, askedAt, text }) => (text === null ? [] : [{ key: `${agentId} ${askedAt}`, agentId, text }]));
      for (const { key, agentId, text } of answers) {
        if (!heard.has(key) && this.#guests.peek().includes(agentId)) this.#toSpeak = [{ id: agentId, answer: text }, ...this.#toSpeak.filter(({ id }) => id !== agentId)];
      }
      heard = new Set(answers.map(({ key }) => key));
    });
  }
}
