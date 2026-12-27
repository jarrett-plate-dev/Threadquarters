import type { Desk } from "./desk.ts";
import { TABLE } from "./desk.ts";
import { distance, distanceToBlock, facingFrom, type Point } from "./geometry.ts";
import type { Happening } from "./happenings.ts";
import { FOAM_LANDS } from "./pose.ts";
import type { You } from "./you.ts";

/** From the edge of a desk. */
const REACH = 1.35;
const GROWN_AFTER = 5;
/** A desk that burns well sets the nearest one on fire, and then the next. */
const SPREADS_AFTER = 7;
const SPREADS_EVERY = 6;
const SPREADS_TO = 7;
/** Nobody comes to help, so in the end the ceiling does. */
const SPRINKLERS_AFTER = 26;
const SPRINKLERS_AT = 6;
const RAINS_FOR = 5.5;
const DROWNED_AFTER = 3;
const ALARM_EVERY = 1.5;
const CRACKLES_EVERY = 0.8;
const HISSES_EVERY = 1.3;
const CEILING = 2.8;

interface Flame {
  /** 1 is as high as they get. */
  heat: number;
  /** How long until it spreads. */
  spreadsIn: number;
}

/** Desks on fire. A joke: nothing is lost, and as soon as it is out everything looks as before. */
export class Blaze {
  readonly #you: You;
  readonly #desks: () => readonly Desk[];
  readonly #happen: (happening: Happening) => void;
  readonly #random: () => number;
  readonly #flames = new Map<number, Flame>();
  /** Seconds since the first match. */
  #burnsFor = 0;
  #rain = 0;
  readonly #due = { alarm: 2, crackle: 0, hiss: 0 };

  constructor(around: { you: You; desks: () => readonly Desk[]; happen: (happening: Happening) => void; random: () => number }) {
    this.#you = around.you;
    this.#desks = around.desks;
    this.#happen = around.happen;
    this.#random = around.random;
  }

  /** Which desks burn, and how high, from 0 to 1. */
  get flames(): ReadonlyMap<number, { readonly heat: number }> {
    return this.#flames;
  }

  /** The sprinklers are on. */
  get isRaining(): boolean {
    return this.#rain > 0;
  }

  /** What you could do about a desk from where you stand. */
  withinReach(): "burning" | "whole" | null {
    const near = this.#nearest();
    return near === null || this.isRaining ? null : this.#flames.has(near) ? "burning" : "whole";
  }

  light(): void {
    const near = this.#nearest();
    if (near !== null && !this.isRaining && !this.#flames.has(near)) this.#catch(near);
  }

  /** You and your extinguisher. It takes a few goes. */
  putOut(): void {
    const near = this.#nearest();
    const flame = near === null ? undefined : this.#flames.get(near);
    if (near === null || !flame) return;
    const before = flame.heat;
    const { at } = this.#desks()[near]!;
    const goes = FOAM_LANDS.map((moment, index) => ({
      at: moment,
      then: () => {
        this.#happen({ what: "foam", at, height: TABLE.height });
        flame.heat = before * (1 - (index + 1) / FOAM_LANDS.length);
        if (index === FOAM_LANDS.length - 1) this.#goesOut(near);
      },
    }));
    this.#you.perform("extinguish", facingFrom(this.#you.position, at), goes);
  }

  update(seconds: number): void {
    this.#rain = Math.max(0, this.#rain - seconds);
    if (this.#flames.size === 0) {
      this.#burnsFor = 0;
      if (this.isRaining) this.#every("hiss", seconds, HISSES_EVERY, () => this.#overhead("hiss"));
      return;
    }
    this.#burnsFor += seconds;
    this.#every("alarm", seconds, ALARM_EVERY, () => this.#overhead("alarm"));
    this.#every("crackle", seconds, CRACKLES_EVERY, () => this.#crackle());
    if (this.isRaining) return this.#drown(seconds);
    for (const [desk, flame] of [...this.#flames]) {
      flame.heat = Math.min(1, flame.heat + seconds / GROWN_AFTER);
      flame.spreadsIn -= seconds;
      if (flame.spreadsIn > 0) continue;
      flame.spreadsIn = SPREADS_EVERY;
      this.#spreadFrom(desk);
    }
    if (this.#burnsFor > SPRINKLERS_AFTER || this.#flames.size >= SPRINKLERS_AT) this.#rain = RAINS_FOR;
  }

  #drown(seconds: number): void {
    this.#every("hiss", seconds, HISSES_EVERY, () => this.#overhead("hiss"));
    for (const [desk, flame] of [...this.#flames]) {
      flame.heat -= seconds / DROWNED_AFTER;
      if (flame.heat <= 0) this.#goesOut(desk);
    }
  }

  #catch(desk: number): void {
    this.#flames.set(desk, { heat: 0.12, spreadsIn: SPREADS_AFTER });
    this.#happen({ what: "ignite", at: this.#desks()[desk]!.at, height: TABLE.height });
  }

  #goesOut(desk: number): void {
    this.#flames.delete(desk);
    this.#happen({ what: "put-out", at: this.#desks()[desk]!.at, height: TABLE.height });
  }

  #spreadFrom(desk: number): void {
    const desks = this.#desks();
    const away = (index: number) => distance(desks[index]!.at, desks[desk]!.at);
    const [next] = [...desks.keys()].filter((index) => !this.#flames.has(index) && away(index) < SPREADS_TO).sort((a, b) => away(a) - away(b));
    if (next !== undefined) this.#catch(next);
  }

  #nearest(): number | null {
    const { position } = this.#you;
    const near = this.#desks()
      .map(({ at }, desk) => ({ desk, away: distanceToBlock({ ...at, ...TABLE }, position) }))
      .filter(({ away }) => away < REACH)
      .sort((a, b) => a.away - b.away);
    return near[0]?.desk ?? null;
  }

  #every(what: "alarm" | "crackle" | "hiss", seconds: number, pause: number, then: () => void): void {
    this.#due[what] -= seconds;
    if (this.#due[what] > 0) return;
    this.#due[what] = pause;
    then();
  }

  #crackle(): void {
    const burning = [...this.#flames.keys()];
    const at: Point = this.#desks()[burning[Math.floor(this.#random() * burning.length)]!]!.at;
    this.#happen({ what: "crackle", at, height: TABLE.height });
  }

  /** From the ceiling above you, so you hear it wherever you are. */
  #overhead(what: "alarm" | "hiss"): void {
    this.#happen({ what, at: this.#you.position, height: CEILING });
  }
}
