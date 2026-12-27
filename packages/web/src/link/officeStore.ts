import { batch, computed, signal } from "@preact/signals";
import {
  AS_BUILT, EMPTY_SHOP, type Agent, type AgentId, type Aside, type Away, type Card, type ConnectGuide, type DeskTalk, type LogEntry, type Model, type Pay, type Project,
  type Recommendation, type Room, type ServerMessage, type ShopState, type SourceStatus, type TimerState, type WorkList,
} from "@office/core";

/** Enough for a day of looking back without asking the server. */
const KEEP_LOG_LINES = 1000;

/** What the server last said, about every team. Screens read it; only server messages change it. */
export class OfficeStore {
  readonly connected = signal(false);
  /** False until the first complete picture came in. */
  readonly ready = signal(false);
  readonly agents = signal<ReadonlyMap<AgentId, Agent>>(new Map());
  /** One for each team, always in the same order. */
  readonly sources = signal<SourceStatus[]>([]);
  readonly projects = signal<Project[]>([]);
  readonly models = signal<Model[]>([]);
  readonly cards = signal<Card[]>([]);
  readonly recommendations = signal<Recommendation[]>([]);
  /** The furniture you moved and the walls you broke. */
  readonly room = signal<Room>(AS_BUILT);
  /** The coins, and what you bought with them. */
  readonly shop = signal<ShopState>(EMPTY_SHOP);
  /** Who is looking something up, who is building and who is testing. */
  readonly work = signal<WorkList>({});
  readonly timer = signal<TimerState>({ timer: null, spells: [] });
  /** What agents answered you in a meeting. */
  readonly asides = signal<Aside[]>([]);
  /** You came back after a while and haven't closed the summary of it yet. */
  readonly away = signal<Away | null>(null);
  readonly connectGuide = signal<ConnectGuide | null>(null);
  /** Newest first. */
  readonly log = signal<LogEntry[]>([]);
  readonly talk = signal<DeskTalk | null>(null);
  /** What came in last. A new object each time, also for the same amount. */
  readonly lastPay = signal<Pay | null>(null);
  /** Leads who need you, whoever waits longest first. */
  readonly needYou = computed(() =>
    this.cards.value
      .filter(({ column }) => column === "needs-you")
      .sort((a, b) => a.since.localeCompare(b.since))
      .flatMap(({ agentId }) => agentId ?? []),
  );

  /** Everything in it arrives at once, so nobody sees new agents without the team they belong to. */
  apply(message: ServerMessage): void {
    batch(() => this.#take(message));
  }

  #take(message: ServerMessage): void {
    switch (message.type) {
      case "welcome":
        this.agents.value = new Map(message.agents.map((agent) => [agent.id, agent]));
        this.sources.value = message.sources;
        this.projects.value = message.projects;
        this.models.value = message.models;
        this.cards.value = message.cards;
        this.recommendations.value = message.recommendations;
        this.room.value = message.room;
        this.shop.value = message.shop;
        this.work.value = message.work;
        this.timer.value = message.timer;
        this.asides.value = message.asides;
        this.away.value = message.away;
        this.connectGuide.value = message.connectGuide;
        this.log.value = message.log.entries;
        this.ready.value = true;
        return;
      case "agent-present":
        this.agents.value = new Map(this.agents.value).set(message.agent.id, message.agent);
        return;
      case "agent-left": {
        const agents = new Map(this.agents.value);
        agents.delete(message.id);
        this.agents.value = agents;
        return;
      }
      case "source-status": {
        const { status } = message;
        const isNew = this.sources.value.every(({ source }) => source !== status.source);
        this.sources.value = isNew ? [...this.sources.value, status] : this.sources.value.map((known) => (known.source === status.source ? status : known));
        return;
      }
      case "projects":
        this.projects.value = message.projects;
        return;
      case "models":
        this.models.value = message.models;
        return;
      case "cards":
        this.cards.value = message.cards;
        return;
      case "recommendations":
        this.recommendations.value = message.recommendations;
        return;
      case "room":
        this.room.value = message.room;
        return;
      case "shop":
        this.shop.value = message.shop;
        return;
      case "paid":
        this.lastPay.value = message.pay;
        return;
      case "work":
        this.work.value = message.work;
        return;
      case "timer":
        this.timer.value = message.timer;
        return;
      case "asides":
        this.asides.value = message.asides;
        return;
      case "away":
        this.away.value = message.away;
        return;
      case "log-entry":
        this.log.value = [message.entry, ...this.log.value].slice(0, KEEP_LOG_LINES);
        return;
      case "talk":
        this.talk.value = message.talk;
    }
  }
}
