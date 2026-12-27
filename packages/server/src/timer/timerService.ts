import { LONGEST_TIMER_MINUTES, minutesBetween, type Timer, type TimerKind, type TimerState } from "@office/core";
import type { OfficeLog } from "../log/officeLog.ts";
import { Topic } from "../shared/topic.ts";
import type { TimerStore } from "./timerStore.ts";

const MINUTE_MS = 60_000;
/** Midnight falls at another moment on every device, so a bit more than today. */
const REMEMBERED_MS = 36 * 60 * MINUTE_MS;

const later = (at: string | number, minutes: number): string => new Date(new Date(at).getTime() + minutes * MINUTE_MS).toISOString();

/** Your focus timer. It runs here and not in the page, so it goes on when you close the tab and shows on every device. */
export class TimerService {
  readonly changed = new Topic<TimerState>();
  readonly #store: TimerStore;
  readonly #log: OfficeLog;
  #bell: NodeJS.Timeout | undefined;

  constructor(store: TimerStore, log: OfficeLog) {
    this.#store = store;
    this.#log = log;
  }

  /** Goes on with a timer from before the office closed. */
  start(): void {
    this.#setBell();
  }

  stop(): void {
    clearTimeout(this.#bell);
  }

  state(): TimerState {
    return { timer: this.#store.timer(), spells: this.#store.spellsSince(new Date(Date.now() - REMEMBERED_MS).toISOString()) };
  }

  begin(kind: TimerKind, minutes: number, about: string | null): void {
    this.#breakOff();
    const now = new Date().toISOString();
    this.#set({ kind, about, startedAt: now, endsAt: later(now, minutes), isOver: false });
  }

  extend(minutes: number): void {
    const timer = this.#store.timer();
    if (!timer) throw new Error("There is no timer running.");
    if (timer.isOver) return this.begin(timer.kind, minutes, timer.about);
    const endsAt = later(timer.endsAt, minutes);
    if (minutesBetween(timer.startedAt, endsAt) > LONGEST_TIMER_MINUTES) throw new Error("That is long enough. Take a break first.");
    this.#set({ ...timer, endsAt });
  }

  putAway(): void {
    this.#breakOff();
    this.#store.clear();
    this.#tell();
  }

  #set(timer: Timer): void {
    this.#store.set(timer);
    this.#tell();
  }

  #tell(): void {
    this.#setBell();
    this.changed.publish(this.state());
  }

  #setBell(): void {
    clearTimeout(this.#bell);
    const timer = this.#store.timer();
    if (timer && !timer.isOver) this.#bell = setTimeout(() => this.#ring(timer), Math.max(0, Date.parse(timer.endsAt) - Date.now()));
  }

  #ring(timer: Timer): void {
    this.#log.writeOffice(`${timer.kind === "focus" ? "Focus time" : "The break"} is over${timer.about ? `: ${timer.about}` : ""}`);
    this.#count(timer, timer.endsAt);
    this.#set({ ...timer, isOver: true });
  }

  /** Stopping early counts for as long as it lasted. */
  #breakOff(): void {
    const timer = this.#store.timer();
    if (timer && !timer.isOver) this.#count(timer, new Date().toISOString());
  }

  #count({ kind, startedAt }: Timer, endedAt: string): void {
    if (kind !== "focus") return;
    const minutes = minutesBetween(startedAt, endedAt);
    if (minutes > 0) this.#store.addSpell({ endedAt, minutes });
  }
}
