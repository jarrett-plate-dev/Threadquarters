import type { AgentId, WorkKind } from "@office/core";
import type { PlacedUse } from "./furniture.ts";
import { distance, type Point } from "./geometry.ts";
import type { Purpose } from "./pieces.ts";
import type { Place } from "./seating.ts";

/** You use things too, under this name. */
export const YOU: AgentId = "you";

export interface Facility extends Place {
  readonly id: string;
  readonly piece: string;
  /** Which of the places at that piece it is. */
  readonly nth: number;
  readonly for: Purpose;
}

/** Everything there is to use in the office apart from the desks, and who is at it: the library, the workshop, the lab, and what is there for a break. */
export class Facilities {
  readonly #random: () => number;
  readonly #all = new Map<string, Facility>();
  readonly #takenBy = new Map<AgentId, Facility>();
  #isOpen: (use: PlacedUse) => boolean = () => true;
  #uses: readonly PlacedUse[] = [];

  constructor(random: () => number) {
    this.#random = random;
  }

  /** The furniture moved, or there is more of it. Whoever is at a piece stays there. */
  arrange(uses: readonly PlacedUse[], isOpen: (use: PlacedUse) => boolean): void {
    this.#uses = uses;
    this.#isOpen = isOpen;
    for (const { id, piece, nth, for: purpose, at, seated = false, poses, lift = 0, bounces = false } of uses) {
      const known = this.#all.get(id);
      if (known) known.spot = at;
      else this.#all.set(id, { id, piece, nth, for: purpose, spot: at, seated, desk: null, poses, lift, bounces });
    }
  }

  placeOf(id: AgentId): Facility | null {
    return this.#takenBy.get(id) ?? null;
  }

  /** Who is at it, or on their way there. */
  usersOf(piece: string): [id: AgentId, place: Facility][] {
    return [...this.#takenBy].filter(([, place]) => place.piece === piece);
  }

  /** Where they were already for this kind of work, or else a free place. Null when everything is taken. */
  workAt(id: AgentId, kind: WorkKind): Facility | null {
    const now = this.placeOf(id);
    if (now?.for === kind) return now;
    this.release(id);
    const place = this.#oneOf(this.#freeFor(kind));
    if (place) this.take(id, place);
    return place;
  }

  /** Somewhere to go for this, or else for that. Null when everything is taken. */
  offer(purposes: readonly Purpose[], notAt: string | null): Facility | null {
    const free = purposes.map((purpose) => this.#freeFor(purpose).filter(({ piece }) => piece !== notAt)).find(({ length }) => length > 0);
    return this.#oneOf(free ?? []);
  }

  /** What you could use from there. */
  near(you: Point, reach: number): Facility | null {
    const away = ({ spot }: Facility) => distance(spot, you);
    return this.#free.filter((place) => away(place) < reach).sort((a, b) => away(a) - away(b))[0] ?? null;
  }

  take(id: AgentId, place: Facility): void {
    this.#takenBy.set(id, place);
  }

  release(id: AgentId): void {
    this.#takenBy.delete(id);
  }

  get #free(): Facility[] {
    const taken = new Set(this.#takenBy.values());
    return this.#uses.filter(this.#isOpen).map(({ id }) => this.#all.get(id)!).filter((place) => !taken.has(place));
  }

  /** At the pieces with the fewest people, so they spread out. */
  #freeFor(purpose: Purpose): Facility[] {
    const crowdAt = (piece: string) => [...this.#takenBy.values()].filter((taken) => taken.piece === piece).length;
    const free = this.#free.filter((place) => place.for === purpose);
    const least = Math.min(...free.map(({ piece }) => crowdAt(piece)));
    return free.filter(({ piece }) => crowdAt(piece) === least);
  }

  #oneOf(places: readonly Facility[]): Facility | null {
    return places[Math.floor(this.#random() * places.length)] ?? null;
  }
}
