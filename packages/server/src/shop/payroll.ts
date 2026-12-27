import { isBusy, minutesBetween, type Agent, type Pay, type TimerState } from "@office/core";
import type { Roster } from "../agents/roster.ts";
import type { TimerService } from "../timer/timerService.ts";
import type { ShopService } from "./shopService.ts";
import type { WageBook, WageFor } from "./wageBook.ts";

const FOR_A_TURN = 10;
/** On top of that, one for each minute of work, but nobody gets rich by being slow. */
const MOST_MINUTES = 50;
const FOR_HELPING = 5;
/** Worth the most, because it is what the work is for. */
const FOR_YOUR_APPROVAL = 40;
/** A tool that signs work off by itself dates that at the moment the work was done. You need a little longer. */
const BY_ITSELF_MS = 5_000;

export interface Wage {
  for: WageFor;
  coins: number;
}

/** Puts coins in the purse for what really gets done in the office. */
export class Payroll {
  readonly #roster: Roster;
  readonly #timer: TimerService;
  readonly #shop: ShopService;
  readonly #book: WageBook;
  /** Focus time up to here has been paid. */
  #paidUntil = "";

  constructor(roster: Roster, timer: TimerService, shop: ShopService, book: WageBook) {
    this.#roster = roster;
    this.#timer = timer;
    this.#shop = shop;
    this.#book = book;
  }

  start(): void {
    this.#paidUntil = this.#timer.state().spells.at(-1)?.endedAt ?? "";
    this.#roster.updated.subscribe(({ before, after }) => {
      const due = wagesFor(before, after).filter((wage) => this.#book.enter(after.id, wage.for, after.since));
      const coins = due.reduce((sum, wage) => sum + wage.coins, 0);
      if (coins > 0) this.#shop.pay({ coins, agentId: after.id });
    });
    this.#timer.changed.subscribe((state) => this.#payFocus(state));
  }

  /** You are on the payroll too: a coin for every minute you focused. */
  #payFocus({ spells }: TimerState): void {
    const coins = spells.filter(({ endedAt }) => endedAt > this.#paidUntil).reduce((sum, { minutes }) => sum + minutes, 0);
    this.#paidUntil = spells.at(-1)?.endedAt ?? this.#paidUntil;
    if (coins > 0) this.#shop.pay({ coins, agentId: null });
  }
}

/** What a change in somebody's day is worth. The first time we see anybody it is nothing: that is old work. */
export function wagesFor(before: Agent | undefined, after: Agent): Wage[] {
  if (!before || after.hidden) return [];
  const isDone = isBusy(before) && !isBusy(after);
  if (after.leadId !== null) return isDone && after.state !== "failed" ? [{ for: "work", coins: FOR_HELPING }] : [];
  if (after.state !== "finished") return [];
  const minutes = Math.min(MOST_MINUTES, Math.max(0, minutesBetween(before.since, after.since)));
  return [
    ...(isDone ? [{ for: "work", coins: FOR_A_TURN + minutes } as const] : []),
    ...(before.signedOffAt === null && isApprovedByYou(after) ? [{ for: "approval", coins: FOR_YOUR_APPROVAL } as const] : []),
  ];
}

const isApprovedByYou = ({ signedOffAt, since }: Agent): boolean => signedOffAt !== null && Date.parse(signedOffAt) - Date.parse(since) > BY_ITSELF_MS;
