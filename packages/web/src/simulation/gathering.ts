import type { AgentId } from "@office/core";
import type { Point, Spot } from "./geometry.ts";
import type { Person } from "./person.ts";
import type { Place } from "./seating.ts";

/** People you called together. Each has a place of their own until you let them go. */
export class Gathering {
  protected readonly places: readonly Place[];
  readonly #guests = new Map<AgentId, Place>();

  constructor(places: readonly Place[]) {
    this.places = places;
  }

  get isOn(): boolean {
    return this.#guests.size > 0;
  }

  get guests(): AgentId[] {
    return [...this.#guests.keys()];
  }

  placeOf(id: AgentId): Place | null {
    return this.#guests.get(id) ?? null;
  }

  release(id: AgentId): void {
    this.#guests.delete(id);
  }

  end(): void {
    this.#guests.clear();
  }

  protected give(person: Person, place: Place): void {
    this.#guests.set(person.agent.id, place);
  }

  /** From left to right as they come, so nobody has to climb over anybody. */
  protected seat(people: Person[], places: readonly Place[]): void {
    const inOrder = (a: Point, b: Point) => a.x - b.x;
    const taken = places.slice(0, people.length).sort((a, b) => inOrder(a.spot, b.spot));
    people.toSorted((a, b) => inOrder(a.position, b.position)).forEach((person, index) => this.give(person, taken[index % taken.length]!));
  }

  /** The furniture moved, and every place with it. */
  protected move(spots: readonly Spot[]): void {
    this.places.forEach((place, index) => (place.spot = spots[index]!));
  }
}
