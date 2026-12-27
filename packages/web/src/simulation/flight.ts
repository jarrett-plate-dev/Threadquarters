import { clamp, distance, facingFrom, type Point } from "./geometry.ts";
import type { Mishap } from "./mishap.ts";
import type { Pose } from "./pose.ts";
import { OUTWARDS, type Side, type WayOut } from "./walls.ts";

/** Metres per second. */
const SPEED = 11;
const SHORTEST_SECONDS = 0.22;
/** The middle of a hole, less how high the hips are in the clip. */
const HEIGHT_AT_WALL = 0.5;
const ARC = 0.45;

/** Outside, up and away until there is only a twinkle left. */
const AWAY = { seconds: 0.85, far: { back: 3, left: 4.5, right: 4.5, front: 1.5 } satisfies Record<Side, number>, high: 3.2, turns: 2.5 };
const GONE_SECONDS = 1.3;

/** Against a wall that holds: stuck for a moment, then down it. */
const SPLAT = { height: 0.85, gap: 0.22, stuck: 0.55, sliding: 1, lying: 0.35 };

type Phase = "to the wall" | "away" | "gone" | "against the wall" | "over";

/** What becomes of somebody you kicked, up to the moment they are back on their chair. */
export class Flight implements Mishap {
  readonly #from: Point;
  readonly #wall: Point;
  readonly #way: WayOut;
  readonly #seconds: number;
  readonly #facing: number;
  #phase: Phase = "to the wall";
  #time = 0;

  constructor(from: Point, way: WayOut) {
    const { side, point: wall } = way.at;
    const out = OUTWARDS[side];
    this.#from = from;
    this.#way = way;
    this.#wall = way.through === "nothing" ? { x: wall.x - out.x * SPLAT.gap, z: wall.z - out.z * SPLAT.gap } : wall;
    this.#seconds = Math.max(SHORTEST_SECONDS, distance(from, this.#wall) / SPEED);
    // Backwards, so they see where they came from.
    this.#facing = facingFrom(this.#wall, from);
  }

  get way(): WayOut {
    return this.#way;
  }

  get phase(): Phase {
    return this.#phase;
  }

  get pose(): Pose {
    return this.#phase === "against the wall" ? "splat" : "tumble";
  }

  get position(): Point {
    const part = this.#part;
    if (this.#phase === "to the wall") return between(this.#from, this.#wall, part);
    if (this.#phase === "against the wall") return this.#wall;
    const out = OUTWARDS[this.#way.at.side];
    const far = AWAY.far[this.#way.at.side] * part;
    return { x: this.#wall.x + out.x * far, z: this.#wall.z + out.z * far };
  }

  get height(): number {
    const part = this.#part;
    if (this.#phase === "to the wall") {
      const end = this.#way.through === "nothing" ? SPLAT.height : HEIGHT_AT_WALL;
      return end * part + ARC * Math.sin(Math.PI * part);
    }
    if (this.#phase === "against the wall") return SPLAT.height * (1 - clamp((this.#time - SPLAT.stuck) / SPLAT.sliding, 0, 1) ** 2);
    return HEIGHT_AT_WALL + (AWAY.high - HEIGHT_AT_WALL) * part;
  }

  get facing(): number {
    if (this.#phase === "against the wall") {
      const out = OUTWARDS[this.#way.at.side];
      return Math.atan2(-out.x, -out.z);
    }
    return this.#facing + (this.#phase === "away" ? this.#part * AWAY.turns * 2 * Math.PI : 0);
  }

  /** Smaller and smaller in the distance. */
  get size(): number {
    return this.#phase === "away" ? 1 - 0.92 * this.#part : this.#phase === "gone" ? 0 : 1;
  }

  /** Returns the phase it came into, or null while it goes on as it was. */
  update(seconds: number): Phase | null {
    this.#time += seconds;
    if (this.#phase === "over" || this.#time < this.#phaseSeconds) return null;
    this.#time = 0;
    this.#phase = this.#next;
    return this.#phase;
  }

  get #next(): Phase {
    if (this.#phase === "to the wall") return this.#way.through === "nothing" ? "against the wall" : "away";
    return this.#phase === "away" ? "gone" : "over";
  }

  get #phaseSeconds(): number {
    return {
      "to the wall": this.#seconds,
      away: AWAY.seconds,
      gone: GONE_SECONDS,
      "against the wall": SPLAT.stuck + SPLAT.sliding + SPLAT.lying,
      over: Infinity,
    }[this.#phase];
  }

  get #part(): number {
    return this.#phase === "gone" ? 1 : clamp(this.#time / this.#phaseSeconds, 0, 1);
  }
}

const between = (a: Point, b: Point, part: number): Point => ({ x: a.x + (b.x - a.x) * part, z: a.z + (b.z - a.z) * part });
