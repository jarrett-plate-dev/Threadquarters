import type { GoodId, Placement } from "@office/core";
import { AT_DOORS, CORRIDORS, FILING_SPOTS, KEEP_CLEAR, POSTING_SPOTS, ROOM, STATIONS, builtInUpTo, frontWith, walkableUpTo } from "./floorPlan.ts";
import { floorOf, layOut, obstaclesIn, type Layout, type Placements } from "./furniture.ts";
import { boundsOf, distanceToBlock, overlap, type Point, type Spot } from "./geometry.ts";
import { PIECES } from "./pieces.ts";
import { WalkingGrid } from "./walkingGrid.ts";

const REACH = 0.75;
/** Things stand in line by themselves. */
const STEP = 0.1;
const TURN = Math.PI / 4;

/** The piece you would get hold of. Something on the rug before the rug itself. */
export function pieceWithin({ spots }: Layout, from: Point): string | null {
  const near = [...spots]
    .map(([id, at]) => ({ id, isFlat: PIECES[id]!.isFlat === true, away: Math.min(...floorOf(id, at).map((block) => distanceToBlock(block, from))) }))
    .filter(({ away }) => away < REACH)
    .sort((a, b) => Number(a.isFlat) - Number(b.isFlat) || a.away - b.away);
  return near[0]?.id ?? null;
}

/** A piece of furniture in your arms. It keeps its distance to you, so it goes wherever you go. */
export class Carrying {
  readonly piece: string;
  readonly #others: Placements;
  readonly #owned: readonly GoodId[];
  readonly #grip: Point;
  /** How many places nobody could get to before you took hold. That isn't the fault of this piece. */
  readonly #lostBefore: number;
  #at: Placement;
  #fits = true;

  /** `moved` is how the room was furnished when you took hold. */
  constructor(piece: string, at: Spot, you: Point, { moved, owned }: { moved: Placements; owned: readonly GoodId[] }) {
    this.piece = piece;
    this.#others = moved;
    this.#owned = owned;
    this.#grip = { x: at.x - you.x, z: at.z - you.z };
    this.#at = { x: at.x, z: at.z, facing: at.facing };
    this.#lostBefore = this.#lostPlaces();
  }

  get name(): string {
    return PIECES[this.piece]!.name;
  }

  /** Where it would land if you let go now. */
  get at(): Placement {
    return this.#at;
  }

  /** Whether it can stay there: nothing in the way, and nobody locked in by it. */
  get fits(): boolean {
    return this.#fits;
  }

  get placements(): Placements {
    return { ...this.#others, [this.piece]: this.#at };
  }

  /** Returns whether it moved. */
  follow(you: Point): boolean {
    return this.#place({ x: you.x + this.#grip.x, z: you.z + this.#grip.z, facing: this.#at.facing });
  }

  turn(you: Point): void {
    this.#at = { ...this.#at, facing: (Math.floor(this.#at.facing / TURN + 1e-6) + 1) * TURN };
    this.follow(you);
    this.#fits = this.#check();
  }

  #place(wanted: Placement): boolean {
    const onLine = { ...wanted, x: Math.round(wanted.x / STEP) * STEP, z: Math.round(wanted.z / STEP) * STEP };
    const at = insideTheRoom(this.piece, onLine, frontWith(this.#owned));
    if (at.x === this.#at.x && at.z === this.#at.z) return false;
    this.#at = at;
    this.#fits = this.#check();
    return true;
  }

  #check(): boolean {
    if (PIECES[this.piece]!.isFlat) return true;
    const layout = layOut(this.placements, this.#owned);
    const others = [...obstaclesIn(layout, this.piece), ...KEEP_CLEAR];
    if (floorOf(this.piece, this.#at).some((block) => others.some((other) => overlap(block, other)))) return false;
    return this.#lostPlaces(layout) <= this.#lostBefore;
  }

  #lostPlaces(layout = layOut(this.placements, this.#owned)): number {
    return new WalkingGrid(walkableUpTo(layout.front), [...builtInUpTo(layout.front), ...obstaclesIn(layout)], CORRIDORS.left).unreachable(placesPeopleGo(layout)).length;
  }
}

/** Where they have to be able to go. A shelf nobody can get to is only a pity. */
export const placesPeopleGo = ({ desks, couchSeats, meetingTable }: Layout): Point[] => [
  CORRIDORS.right,
  ...desks.flatMap(({ leadSeat, helperSeats }) => [leadSeat, ...helperSeats]),
  ...couchSeats,
  meetingTable.head,
  ...meetingTable.seats,
  ...POSTING_SPOTS,
  ...FILING_SPOTS,
  ...Object.values(STATIONS),
  ...Object.values(AT_DOORS),
];

function insideTheRoom(piece: string, at: Placement, front: number): Placement {
  const { minX, maxX, minZ, maxZ } = boundsOf(floorOf(piece, at));
  return {
    ...at,
    x: at.x + Math.max(0, ROOM.minX - minX) - Math.max(0, maxX - ROOM.maxX),
    z: at.z + Math.max(0, ROOM.minZ - minZ) - Math.max(0, maxZ - front),
  };
}
