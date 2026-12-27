import { signal, type ReadonlySignal } from "@preact/signals";
import type { AgentId } from "@office/core";
import type { OfficeStore } from "../link/officeStore.ts";
import { sidesOf, type Sides } from "../shared/disagreement.ts";
import type { OfficeSimulation } from "../simulation/officeSimulation.ts";
import type { Bout, Boxer, FightNights, Speech } from "../ui/office.ts";

interface Poster {
  question: string;
  sides: Sides | null;
  names: readonly [string, string];
}

/** Who fights whom about what, for the poster, the card on your screen and what the two of them shout. Nothing of it leaves this page. */
export class Promoter implements FightNights {
  readonly #store: OfficeStore;
  readonly #simulation: OfficeSimulation;
  readonly #bout = signal<Bout | null>(null);
  readonly #speeches = signal<Speech[]>([]);
  #poster: Poster | null = null;

  constructor(store: OfficeStore, simulation: OfficeSimulation) {
    this.#store = store;
    this.#simulation = simulation;
  }

  get bout(): ReadonlySignal<Bout | null> {
    return this.#bout;
  }

  /** What they have to say about it, before the first blow and after the last. */
  get speeches(): ReadonlySignal<Speech[]> {
    return this.#speeches;
  }

  start = (red: AgentId, blue: AgentId, question: string): boolean => {
    if (!this.#simulation.startFight(red, blue)) return false;
    const nameOf = (id: AgentId) => this.#store.agents.peek().get(id)?.name ?? "Somebody";
    this.#poster = { question: question.trim(), sides: sidesOf(question), names: [nameOf(red), nameOf(blue)] };
    this.#bout.value = null;
    return true;
  };

  rematch = (): void => {
    const { question, boxers } = this.#bout.peek() ?? {};
    if (boxers && question !== undefined) this.start(boxers[0].agentId, boxers[1].agentId, question);
  };

  close = (): void => {
    if (!this.#simulation.fight) this.#bout.value = null;
  };

  /** Call after every step of the simulation. */
  update(): void {
    const { fight } = this.#simulation;
    if (!fight) {
      const last = this.#bout.peek();
      if (last?.isOn) this.#bout.value = last.winner === null ? null : { ...last, isOn: false };
      if (this.#speeches.peek().length > 0) this.#speeches.value = [];
      return;
    }
    const { question, sides, names } = this.#poster!;
    const boxer = (corner: 0 | 1): Boxer => ({ agentId: fight.corners[corner], name: names[corner], says: sides?.[corner] ?? null, health: fight.health[corner] });
    const now: Bout = { question, boxers: [boxer(0), boxer(1)], phase: fight.phase, winner: fight.winner, isOn: true };
    if (JSON.stringify(now) === JSON.stringify(this.#bout.peek())) return;
    this.#bout.value = now;
    this.#speeches.value = speechesOf(now);
  }
}

function speechesOf({ boxers, phase, winner }: Bout): Speech[] {
  const say = (corner: 0 | 1, words: string): Speech => ({ agentId: boxers[corner].agentId, words });
  if (phase === "facing off") return [say(0, `${boxers[0].says ?? "I'm right"}!`), say(1, `${boxers[1].says ?? "No, I am"}!`)];
  if (winner === null) return [];
  const { says } = boxers[winner];
  return [say(winner, says ? `Told you. ${says}!` : "Told you.")];
}
