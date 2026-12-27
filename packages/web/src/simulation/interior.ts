import type { GoodId, Placement } from "@office/core";
import { Carrying, pieceWithin } from "./carrying.ts";
import { CORRIDORS, DOORWAYS, ROOM, builtInUpTo, walkableUpTo } from "./floorPlan.ts";
import { isCovered, layOut, obstaclesIn, type Layout, type Placements, type PlacedUse } from "./furniture.ts";
import { distanceToBlock, type Block, type Point, type Rect } from "./geometry.ts";
import { PIECES } from "./pieces.ts";
import { floorOfRing } from "./ring.ts";
import { WalkingGrid } from "./walkingGrid.ts";

/** To find a free piece of floor by luck. */
const TRIES = 30;
const ELBOW_ROOM = 0.35;
/** Between the board and the meeting table, where nothing ever stands. */
const CENTRE: Point = { x: 0, z: -2.6 };

/** How the office is furnished, what is in the way because of it, and the piece in your arms. */
export class Interior {
  readonly #onChange: (what: "furniture" | "carried piece") => void;
  #moved: Placements = {};
  #owned: readonly GoodId[] = [];
  #carrying: Carrying | null = null;
  #layout = layOut({});
  #obstacles!: Block[];
  #grid!: WalkingGrid;
  #outOfReach!: ReadonlySet<string>;
  #isRingUp = false;

  /** Hears it when furniture stands elsewhere, or when only the piece in your arms does. */
  constructor(onChange: (what: "furniture" | "carried piece") => void) {
    this.#onChange = onChange;
    this.#clearTheWay();
  }

  /** Where everything stands, with what you carry where you carry it. */
  get layout(): Layout {
    return this.#layout;
  }

  /** Between the walls. */
  get floor(): Rect {
    return { ...ROOM, maxZ: this.#layout.front };
  }

  /** What you have to walk around. A piece in your arms isn't. */
  get obstacles(): readonly Block[] {
    return this.#obstacles;
  }

  get carrying(): Pick<Carrying, "piece" | "name" | "fits" | "at"> | null {
    return this.#carrying;
  }

  findPath(from: Point, to: Point): Point[] {
    return this.#grid.path(from, to);
  }

  /** Any free piece of floor, or one not too far from somewhere. */
  somewhere(random: () => number, near?: { point: Point; within: number }): Point {
    const { point: middle, within } = near ?? { point: CENTRE, within: Infinity };
    const { floor } = this;
    const area = {
      minX: Math.max(floor.minX, middle.x - within),
      maxX: Math.min(floor.maxX, middle.x + within),
      minZ: Math.max(floor.minZ, middle.z - within),
      maxZ: Math.min(floor.maxZ, middle.z + within),
    };
    const choices = Array.from({ length: TRIES }, () => ({ x: area.minX + random() * (area.maxX - area.minX), z: area.minZ + random() * (area.maxZ - area.minZ) }));
    return choices.find((point) => this.#obstacles.every((block) => distanceToBlock(block, point) > ELBOW_ROOM)) ?? near?.point ?? CENTRE;
  }

  /** Whether somebody could go there now: nothing in the way, and not in your arms. */
  canGoTo({ id, piece }: PlacedUse): boolean {
    return !this.#outOfReach.has(id) && piece !== this.#carrying?.piece;
  }

  /** As it is in the office's books. */
  arrange(moved: Placements): void {
    if (JSON.stringify(moved) === JSON.stringify(this.#moved)) return;
    // What the books say about a piece from another version of the office is of no use here.
    this.#moved = Object.fromEntries(Object.entries(moved).filter(([id]) => id in PIECES));
    this.#furnish();
  }

  /** What you bought. Tells what is new since then. */
  own(goods: readonly GoodId[]): string[] {
    if (goods.join() === this.#owned.join()) return [];
    const before = this.#layout.spots;
    this.#owned = goods;
    this.#furnish();
    return [...this.#layout.spots.keys()].filter((piece) => !before.has(piece));
  }

  /** The meeting table makes way for the boxing ring, and comes back when it is gone. */
  putUpRing(isUp: boolean): void {
    if (isUp === this.#isRingUp) return;
    this.#isRingUp = isUp;
    this.#furnish();
  }

  /** The name of what you could pick up from there. */
  pieceWithin(from: Point): string | null {
    const piece = this.#carrying ? null : pieceWithin(this.#layout, from);
    return piece === null ? null : PIECES[piece]!.name;
  }

  /** Returns whether there was something. */
  pickUp(from: Point): boolean {
    const piece = this.#carrying ? null : pieceWithin(this.#layout, from);
    if (piece === null) return false;
    this.#carrying = new Carrying(piece, this.#layout.spots.get(piece)!, from, { moved: this.#moved, owned: this.#owned });
    this.#furnish();
    return true;
  }

  /** It comes along with you. */
  follow(you: Point): void {
    if (this.#carrying?.follow(you)) this.#showCarried();
  }

  turn(you: Point): void {
    if (!this.#carrying) return;
    this.#carrying.turn(you);
    this.#showCarried();
  }

  /** Tells what stands where now. Null when it can't stay there: then you still hold it. */
  putDown(): { piece: string; to: Placement } | null {
    if (!this.#carrying?.fits) return null;
    const { piece, at, placements } = this.#carrying;
    this.#moved = placements;
    this.letGo();
    return { piece, to: at };
  }

  /** It goes back to where you took it from. */
  letGo(): void {
    if (!this.#carrying) return;
    this.#carrying = null;
    this.#furnish();
  }

  #furnish(): void {
    this.#layout = layOut(this.#carrying?.placements ?? this.#moved, this.#owned);
    this.#clearTheWay();
    this.#onChange("furniture");
  }

  /** The rest of the room stays as it is, so this can be done all the time. */
  #showCarried(): void {
    this.#layout = layOut(this.#carrying!.placements, this.#owned);
    this.#onChange("carried piece");
  }

  #clearTheWay(): void {
    const { front, ring, uses } = this.#layout;
    const others = obstaclesIn(this.#layout, this.#carrying?.piece, this.#isRingUp ? "meeting-table" : null);
    const inTheWay = [...builtInUpTo(front), ...others, ...(this.#isRingUp ? [floorOfRing(ring)] : [])];
    this.#obstacles = [...inTheWay, ...DOORWAYS];
    this.#grid = new WalkingGrid(walkableUpTo(front), inTheWay, CORRIDORS.left);
    const lost = new Set<Point>(this.#grid.unreachable(uses.map(({ at }) => at)));
    this.#outOfReach = new Set(uses.filter((use) => lost.has(use.at) || isCovered(this.#layout, use)).map(({ id }) => id));
  }
}
