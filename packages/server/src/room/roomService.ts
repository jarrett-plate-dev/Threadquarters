import { HALVES, type Half, type Hole, type Placement, type Room } from "@office/core";
import { Topic } from "../shared/topic.ts";
import type { RoomStore } from "./roomStore.ts";

/** Far more than there is furniture, so a page gone wrong can't fill the disk. */
const MOST_PIECES = 100;
/** After that somebody quietly repairs the oldest. */
const MOST_HOLES = 30;

/** How the office is furnished, which of its walls have holes, and which team has which half. What fits where is for the page to say: it knows the floor plan. */
export class RoomService {
  readonly changed = new Topic<Room>();
  readonly #store: RoomStore;

  constructor(store: RoomStore) {
    this.#store = store;
  }

  now(): Room {
    return this.#store.room();
  }

  moveFurniture(piece: string, to: Placement): void {
    const { moved } = this.now();
    if (!(piece in moved) && Object.keys(moved).length >= MOST_PIECES) throw new Error("There is too much furniture in here.");
    this.#store.place(piece, to);
    this.#tell();
  }

  putFurnitureBack(): void {
    this.#store.forgetFurniture();
    this.#tell();
  }

  breakWall(hole: Hole): void {
    this.#store.addHole(hole);
    const { holes } = this.now();
    for (const { id } of holes.slice(0, Math.max(0, holes.length - MOST_HOLES))) this.#store.removeHole(id);
    this.#tell();
  }

  repairWall(holeId: string | null): void {
    if (holeId === null) this.#store.removeAllHoles();
    else this.#store.removeHole(holeId);
    this.#tell();
  }

  /**
   * A new team gets the half it wishes for, or else the one that is free. From then on it is
   * theirs, unless a team that was here before them has it. Teams that aren't `present` take no space.
   */
  halfFor(source: string, wish: Half | null, present: readonly string[]): Half {
    const halves = this.#store.halves();
    const theirs = halves.get(source) ?? null;
    const teams = [...halves.keys()];
    const before = theirs === null ? teams : teams.slice(0, teams.indexOf(source));
    const taken = before.filter((team) => present.includes(team)).map((team) => halves.get(team));
    const free = HALVES.filter((half) => !taken.includes(half));
    const half = [theirs, wish].find((one) => one !== null && free.includes(one)) ?? free[0] ?? HALVES[0];
    if (half !== theirs) this.#store.giveHalf(source, half);
    return half;
  }

  #tell(): void {
    this.changed.publish(this.now());
  }
}
