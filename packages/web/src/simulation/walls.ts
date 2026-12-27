/** Which walls you can break and where. Only the board, the doors and the cabinet always hold. */
import type { Hole, HoleShape, Wall } from "@office/core";
import { CABINETS, DOORS, GARDEN_FROM, ROOM, WHITEBOARD, WINDOWS } from "./floorPlan.ts";
import { clamp, distance, type Point } from "./geometry.ts";

/** Half of how wide a hole is, with some wall around it. */
const ROOM_FOR: Record<HoleShape, number> = { person: 0.62, kick: 0.5, window: 0 };
/** Two holes closer than this would run into each other, so it becomes one. */
const APART = 1.2;
/** Somebody who would hit the edge of the board goes just past it. */
const MOST_ASIDE = 0.9;
const FRAME = 0.08;

/** The side towards the camera has no wall. */
export type Side = Wall | "front";

export interface Impact {
  side: Side;
  /** x on the back wall and in front, z on the others. */
  along: number;
  point: Point;
}

const impactOn = (side: Wall, along: number): Impact => ({
  side,
  along,
  point: side === "back" ? { x: along, z: ROOM.minZ } : { x: side === "left" ? ROOM.minX : ROOM.maxX, z: along },
});

/** The garden has no walls, only a hedge. You go over that. */
export const isOpen = ({ side, along }: Impact): boolean => side === "front" || (side !== "back" && along > GARDEN_FROM);

/** Straight out through it, of length 1. */
export const OUTWARDS: Record<Side, Point> = { back: { x: 0, z: -1 }, front: { x: 0, z: 1 }, left: { x: -1, z: 0 }, right: { x: 1, z: 0 } };

export type WayOut =
  /** Nothing in the way: the open side, or a door. */
  | { through: "opening"; at: Impact }
  /** `isNew` when it isn't there yet. */
  | { through: "hole"; at: Impact; hole: Hole; isNew: boolean }
  /** This one holds. */
  | { through: "nothing"; at: Impact };

function throughHole(wall: Wall, along: number, shape: HoleShape, holes: readonly Hole[]): WayOut {
  const near = holes.find((hole) => hole.wall === wall && (hole.shape === "window") === (shape === "window") && Math.abs(hole.along - along) < APART);
  if (!near) return { through: "hole", at: impactOn(wall, along), hole: { id: `${wall}:${along.toFixed(2)}`, wall, along, shape }, isNew: true };
  // A person doesn't fit where only a foot went in: that hole gets bigger.
  const isTooSmall = near.shape === "kick" && shape === "person";
  return { through: "hole", at: impactOn(wall, near.along), hole: isTooSmall ? { ...near, shape } : near, isNew: isTooSmall };
}

const isWithin = ({ x, width }: { x: number; width: number }, along: number): boolean => Math.abs(along - x) < width / 2;

/** Where plain wall is wide enough, not too far aside. Null when there is none. */
function nearestPlain(plain: Stretch[], along: number, room: number): number | null {
  const choices = plain.filter(([from, to]) => to - from >= 2 * room).map(([from, to]) => clamp(along, from + room, to - room));
  const best = choices.sort((a, b) => Math.abs(a - along) - Math.abs(b - along))[0];
  return best === undefined || Math.abs(best - along) > MOST_ASIDE ? null : best;
}

/** Wall with nothing on it, from one thing to the next. */
type Stretch = [from: number, to: number];
const PLAIN_BACK = plainBack();

function plainBack(): Stretch[] {
  const things = [...Object.values(DOORS), ...WINDOWS, WHITEBOARD, { x: CABINETS.x, width: CABINETS.count * CABINETS.width }];
  const taken = things.map(({ x, width }) => [x - width / 2 - FRAME, x + width / 2 + FRAME] as const).sort((a, b) => a[0] - b[0]);
  return [...taken, [ROOM.maxX, ROOM.maxX] as const].map(([to], index) => [taken[index - 1]?.[1] ?? ROOM.minX, to]);
}

/** A hole as it is right now. */
export interface Breach {
  hole: Hole;
  /** 1 as kicked, less while you repair it. */
  open: number;
}

/** The walls around the office, and the holes in them. */
export class Walls {
  /** Where the floor ends. */
  front = ROOM.maxZ;
  readonly #breaches = new Map<Hole["id"], Breach>();

  get breaches(): readonly Breach[] {
    return [...this.#breaches.values()];
  }

  get holes(): Hole[] {
    return this.breaches.map(({ hole }) => hole);
  }

  /** Where you end up when you go straight on. */
  straightAhead(from: Point, facing: number): Impact {
    const [dx, dz] = [Math.sin(facing), Math.cos(facing)];
    const toX = dx > 0 ? (ROOM.maxX - from.x) / dx : dx < 0 ? (ROOM.minX - from.x) / dx : Infinity;
    const toZ = dz > 0 ? (this.front - from.z) / dz : dz < 0 ? (ROOM.minZ - from.z) / dz : Infinity;
    if (toX < toZ) return impactOn(dx > 0 ? "right" : "left", from.z + dz * toX);
    const along = from.x + dx * toZ;
    return dz > 0 ? { side: "front", along, point: { x: along, z: this.front } } : impactOn("back", along);
  }

  /** What gives way when somebody, or a foot, comes in at this place. */
  wayOut(at: Impact, shape: "person" | "kick"): WayOut {
    const { side, along } = at;
    if (side === "front" || isOpen(at)) return { through: "opening", at };
    if (side === "back") {
      const door = Object.values(DOORS).find((one) => isWithin(one, along));
      if (shape === "person" && door) return { through: "opening", at: impactOn(side, clamp(along, door.x - 0.2, door.x + 0.2)) };
      const window = WINDOWS.find((one) => isWithin(one, along));
      if (window) return throughHole(side, window.x, "window", this.holes);
    }
    const plain: Stretch[] = side === "back" ? PLAIN_BACK : [[ROOM.minZ, Math.min(this.front, GARDEN_FROM)]];
    const place = nearestPlain(plain, along, ROOM_FOR[shape]);
    return place === null ? { through: "nothing", at } : throughHole(side, place, shape, this.holes);
  }

  /** The window at that place, broken. Null when there is none, or no glass in it any more. */
  windowAt({ side, along }: Impact): Hole | null {
    const window = side === "back" ? WINDOWS.find((one) => isWithin(one, along)) : undefined;
    const way = window && throughHole("back", window.x, "window", this.holes);
    return way?.through === "hole" && way.isNew ? way.hole : null;
  }

  /** Makes them the same as in the office's books. One you are repairing stays as far as it is. */
  match(holes: readonly Hole[]): void {
    const ids = new Set(holes.map(({ id }) => id));
    for (const id of this.#breaches.keys()) if (!ids.has(id)) this.#breaches.delete(id);
    for (const hole of holes) if (this.#breaches.get(hole.id)?.hole.shape !== hole.shape) this.break(hole);
  }

  break(hole: Hole): void {
    this.#breaches.set(hole.id, { hole, open: 1 });
  }

  close(breach: Breach): void {
    this.#breaches.delete(breach.hole.id);
  }

  nearest(to: Point, reach: number): Breach | null {
    const away = ({ hole }: Breach) => distance(to, placeOf(hole));
    const [best] = this.breaches.filter((breach) => away(breach) < reach).sort((a, b) => away(a) - away(b));
    return best ?? null;
  }
}

export const placeOf = ({ wall, along }: Hole): Point => impactOn(wall, along).point;
