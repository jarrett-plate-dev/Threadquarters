import type { Agent, AgentId, Half } from "@office/core";
import type { Layout } from "./furniture.ts";
import type { Spot } from "./geometry.ts";
import { halfOfDesk } from "./pieces.ts";
import type { Pose } from "./pose.ts";
import type { TeamHalves } from "./teamHalves.ts";

export interface Place {
  /** Moves along with the furniture. */
  spot: Spot;
  readonly seated: boolean;
  /** Index of the desk. Null when it is at none. */
  readonly desk: number | null;
  /** What they do there, over and over, when that isn't up to their state. */
  poses?: readonly Pose[];
  /** How far above the floor. */
  lift?: number;
  bounces?: boolean;
}

/** All places there are, in the order they fill up. */
interface Places {
  desks: { lead: Place; helpers: Place[] }[];
  couch: Place[];
  standing: Place[];
}

function placesIn({ desks, couchSeats, loungeStanding }: Layout): Places {
  const at = (desk: number | null, seated: boolean) => (spot: Spot): Place => ({ spot, seated, desk });
  return {
    desks: desks.map(({ leadSeat, helperSeats, standing }, desk) => ({
      lead: at(desk, true)(leadSeat),
      helpers: [...helperSeats.map(at(desk, true)), ...standing.map(at(desk, false))],
    })),
    couch: couchSeats.map(at(null, true)),
    standing: loungeStanding.map(at(null, false)),
  };
}

const listOf = ({ desks, couch, standing }: Places): Place[] => [...desks.flatMap(({ lead, helpers }) => [lead, ...helpers]), ...couch, ...standing];

/** Who sits where. A place stays yours until you leave, and helpers sit with their lead. */
export class Seating {
  readonly #all: Places;
  readonly #halves: TeamHalves;
  readonly #taken = new Map<AgentId, Place>();

  constructor(layout: Layout, halves: TeamHalves) {
    this.#all = placesIn(layout);
    this.#halves = halves;
  }

  /** The furniture moved, and every place on it with it. */
  arrange(layout: Layout): void {
    const now = listOf(placesIn(layout));
    listOf(this.#all).forEach((place, index) => (place.spot = now[index]!.spot));
  }

  placeFor(agent: Agent): Place {
    const mine = this.#taken.get(agent.id);
    if (mine) return mine;
    const place = this.#firstFree(this.#choices(agent));
    this.#taken.set(agent.id, place);
    return place;
  }

  release(id: AgentId): void {
    this.#taken.delete(id);
  }

  #choices(agent: Agent): Place[] {
    const { desks, couch, standing } = this.#all;
    if (agent.leadId === null) return this.#placesForLeads(this.#halves.halfOf(agent.source));
    const desk = this.#taken.get(agent.leadId)?.desk ?? null;
    return desk === null ? [...standing, ...couch].reverse() : desks[desk]!.helpers;
  }

  /** On their own team's side first. With two teams the couch comes before a desk of the others, and then the one furthest away from them. */
  #placesForLeads(half: Half): Place[] {
    const { desks, couch, standing } = this.#all;
    const mine = desks.filter((_, index) => halfOfDesk(index) === half).map(({ lead }) => lead);
    const theirs = desks.filter((_, index) => halfOfDesk(index) !== half).map(({ lead }) => lead);
    return this.#halves.areShared ? [...mine, ...couch, ...theirs.reverse(), ...standing] : [...mine, ...theirs, ...couch, ...standing];
  }

  /** A full house shares the places at the end of the list. */
  #firstFree(choices: Place[]): Place {
    const taken = new Set(this.#taken.values());
    return choices.find((place) => !taken.has(place)) ?? choices[choices.length - 1 - (taken.size % 3)]!;
  }
}
