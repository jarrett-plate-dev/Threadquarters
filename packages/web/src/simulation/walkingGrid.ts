import { boundsOf, clamp, distance, type Block, type Point, type Rect } from "./geometry.ts";

const CELL = 0.2;
const BODY = 0.24;
/** From a chair or a spot against a wall to the nearest place where you can stand. */
const ONE_STEP = 1;
const NOWHERE = -1;
const DIAGONAL = Math.SQRT2;
const STRAIGHT = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
const NEIGHBOURS = [
  [1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1],
  [1, 1, DIAGONAL], [1, -1, DIAGONAL], [-1, 1, DIAGONAL], [-1, -1, DIAGONAL],
] as const;

/** A block with room for a body around it, and its turn worked out beforehand: it is asked about a lot. */
interface Grown {
  x: number;
  z: number;
  sin: number;
  cos: number;
  halfWidth: number;
  halfDepth: number;
}

/** Finds the way around the furniture: A* over small squares, then the corners are cut. */
export class WalkingGrid {
  readonly #area: Rect;
  readonly #obstacles: Grown[];
  readonly #columns: number;
  readonly #rows: number;
  readonly #blocked: boolean[];

  /** Only floor that you can get to from the entrance counts. Between two chairs there may be a bit that you can't. */
  constructor(area: Rect, obstacles: Block[], entrance: Point) {
    this.#area = area;
    this.#obstacles = obstacles.map(({ x, z, facing, width, depth }) => ({
      x, z, sin: Math.sin(facing), cos: Math.cos(facing), halfWidth: width / 2 + BODY, halfDepth: depth / 2 + BODY,
    }));
    this.#columns = Math.ceil((area.maxX - area.minX) / CELL);
    this.#rows = Math.ceil((area.maxZ - area.minZ) / CELL);
    this.#blocked = Array.from({ length: this.#columns * this.#rows }, () => false);
    obstacles.forEach((block, index) => this.#block(block, this.#obstacles[index]!));
    const reached = this.#reachedFrom(this.#nearestFree(entrance));
    this.#blocked.forEach((_, cell) => (this.#blocked[cell] = !reached[cell]));
  }

  /**
   * The corners to walk along, ending exactly at `to`. Chairs stand in places nobody can walk
   * through, so the first and last step may cross a blocked square.
   */
  path(from: Point, to: Point): Point[] {
    const start = this.#nearestFree(from);
    const end = this.#nearestFree(to);
    const cells = this.#search(start, end);
    if (!cells) return [to];
    return [...this.#cutCorners([from, ...cells.map((cell) => this.#center(cell))]).slice(1), to];
  }

  /** Those you can't walk to, or not close enough to take a last step. */
  unreachable(places: Point[]): Point[] {
    return places.filter((place) => this.#cellsWithin(place, ONE_STEP).length === 0);
  }

  /** Straight steps are enough: a diagonal one needs both squares beside it as well. */
  #reachedFrom(start: number): Uint8Array {
    const reached = new Uint8Array(this.#blocked.length);
    const toDo = [start];
    reached[start] = 1;
    for (let cell = toDo.pop(); cell !== undefined; cell = toDo.pop()) {
      const column = cell % this.#columns;
      const row = Math.floor(cell / this.#columns);
      for (const [dx, dz] of STRAIGHT) {
        const next = this.#freeAt(column + dx, row + dz);
        if (next === null || reached[next]) continue;
        reached[next] = 1;
        toDo.push(next);
      }
    }
    return reached;
  }

  #block({ x, z, facing, width, depth }: Block, grown: Grown): void {
    const { minX, maxX, minZ, maxZ } = boundsOf([{ x, z, facing, width: width + 2 * BODY, depth: depth + 2 * BODY }]);
    for (const cell of this.#cellsBetween({ x: minX, z: minZ }, { x: maxX, z: maxZ })) if (isInside(grown, this.#center(cell))) this.#blocked[cell] = true;
  }

  #search(start: number, end: number): number[] | null {
    const cells = this.#blocked.length;
    const cost = new Float64Array(cells).fill(Infinity);
    const cameFrom = new Int32Array(cells).fill(NOWHERE);
    const done = new Uint8Array(cells);
    const goal = this.#center(end);
    const open = new ToDo();
    cost[start] = 0;
    open.add(start, 0);
    for (let current = open.takeNearest(); current !== undefined; current = open.takeNearest()) {
      if (current === end) return trace(cameFrom, end);
      // One that got a shorter way is in there twice.
      if (done[current]) continue;
      done[current] = 1;
      const column = current % this.#columns;
      const row = Math.floor(current / this.#columns);
      for (const [dx, dz, step] of NEIGHBOURS) {
        const next = this.#freeAt(column + dx, row + dz);
        // No squeezing diagonally between two corners.
        if (next === null || (dx !== 0 && dz !== 0 && (this.#freeAt(column + dx, row) === null || this.#freeAt(column, row + dz) === null))) continue;
        const total = cost[current]! + step;
        if (total >= cost[next]!) continue;
        cost[next] = total;
        cameFrom[next] = current;
        open.add(next, total + distance(this.#center(next), goal) / CELL);
      }
    }
    return null;
  }

  /** Drops every corner that can be skipped by walking straight. */
  #cutCorners(points: Point[]): Point[] {
    const kept = [points[0]!];
    let from = 0;
    while (from < points.length - 1) {
      let next = from + 1;
      while (next < points.length - 1 && this.#canWalkStraight(points[from]!, points[next + 1]!)) next++;
      kept.push(points[next]!);
      from = next;
    }
    return kept;
  }

  #canWalkStraight(a: Point, b: Point): boolean {
    const between = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 };
    const half = distance(a, b) / 2;
    const near = this.#obstacles.filter((grown) => distance(grown, between) < half + grown.halfWidth + grown.halfDepth);
    const steps = Math.ceil(distance(a, b) / (CELL / 2));
    for (let step = 1; step <= steps; step++) {
      const part = step / steps;
      const point = { x: a.x + (b.x - a.x) * part, z: a.z + (b.z - a.z) * part };
      if (near.some((grown) => isInside(grown, point))) return false;
    }
    return true;
  }

  #nearestFree(point: Point): number {
    const near = this.#cellsWithin(point, ONE_STEP);
    const choices = near.length > 0 ? near : [...this.#blocked.keys()].filter((cell) => !this.#blocked[cell]);
    const away = (cell: number) => distance(this.#center(cell), point);
    return choices.reduce((best, cell) => (away(cell) < away(best) ? cell : best), choices[0] ?? 0);
  }

  /** The free ones. */
  #cellsWithin({ x, z }: Point, reach: number): number[] {
    return [...this.#cellsBetween({ x: x - reach, z: z - reach }, { x: x + reach, z: z + reach })].filter(
      (cell) => !this.#blocked[cell] && distance(this.#center(cell), { x, z }) <= reach,
    );
  }

  *#cellsBetween(from: Point, to: Point): Generator<number> {
    const columnAt = (x: number) => clamp(Math.floor((x - this.#area.minX) / CELL), 0, this.#columns - 1);
    const rowAt = (z: number) => clamp(Math.floor((z - this.#area.minZ) / CELL), 0, this.#rows - 1);
    for (let row = rowAt(from.z); row <= rowAt(to.z); row++) {
      for (let column = columnAt(from.x); column <= columnAt(to.x); column++) yield row * this.#columns + column;
    }
  }

  /** Null when you can't stand there. */
  #freeAt(column: number, row: number): number | null {
    if (column < 0 || row < 0 || column >= this.#columns || row >= this.#rows) return null;
    const cell = row * this.#columns + column;
    return this.#blocked[cell] ? null : cell;
  }

  #center(cell: number): Point {
    return {
      x: this.#area.minX + ((cell % this.#columns) + 0.5) * CELL,
      z: this.#area.minZ + (Math.floor(cell / this.#columns) + 0.5) * CELL,
    };
  }
}

/** The squares still to look at, the one that promises the shortest way first: a binary heap. */
class ToDo {
  readonly #heap: { cell: number; promise: number }[] = [];

  add(cell: number, promise: number): void {
    const heap = this.#heap;
    let at = heap.length;
    heap.push({ cell, promise });
    while (at > 0) {
      const parent = (at - 1) >> 1;
      if (heap[parent]!.promise <= heap[at]!.promise) return;
      this.#swap(at, parent);
      at = parent;
    }
  }

  takeNearest(): number | undefined {
    const heap = this.#heap;
    if (heap.length === 0) return undefined;
    this.#swap(0, heap.length - 1);
    const { cell } = heap.pop()!;
    for (let at = 0; ; ) {
      const [left, right] = [2 * at + 1, 2 * at + 2];
      const promiseOf = (index: number) => heap[index]?.promise ?? Infinity;
      const nearest = promiseOf(right) < promiseOf(left) ? right : left;
      if (promiseOf(nearest) >= promiseOf(at)) return cell;
      this.#swap(at, nearest);
      at = nearest;
    }
  }

  #swap(a: number, b: number): void {
    const heap = this.#heap;
    [heap[a], heap[b]] = [heap[b]!, heap[a]!];
  }
}

function isInside({ x, z, sin, cos, halfWidth, halfDepth }: Grown, point: Point): boolean {
  const [dx, dz] = [point.x - x, point.z - z];
  return Math.abs(dx * cos - dz * sin) < halfWidth && Math.abs(dx * sin + dz * cos) < halfDepth;
}

function trace(cameFrom: Int32Array, end: number): number[] {
  const cells: number[] = [];
  for (let cell = end; cell !== NOWHERE; cell = cameFrom[cell]!) cells.push(cell);
  return cells.reverse();
}
