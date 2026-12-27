import { Fidgets } from "./fidgets.ts";
import { clamp, distanceToBlock, facingFrom, isWithin, placedAt, seenFrom, turnTowards, type Block, type Point, type Rect, type Spot } from "./geometry.ts";
import { heightOn } from "./platform.ts";
import { GESTURES, poseIn, type Gesture, type Pose } from "./pose.ts";
import type { Place } from "./seating.ts";

/** Metres per second. */
const SPEED = 3.3;
/** With a couch in your arms, or a computer. */
const HAULING_SPEED = 2.2;
/** With a revolver in your hands. */
const PROWLING_SPEED = 2;
const ACCELERATION = 14;
const TURNING_SPEED = 12;
const RADIUS = 0.25;
const TOUCHING = 0.01;
const MOVING = 0.3;
/** In the middle of the room, with the desks on one side of you and the workshop on the other. */
const COMING_IN: Point = { x: 0, z: 9.2 };
const HABITS: readonly Gesture[] = ["stretch"];

/** Which way you push, at most 1 long. */
export interface Steering {
  x: number;
  z: number;
}

/** Where you can be, and what is in the way there. */
interface Surroundings {
  floor: Rect;
  obstacles: readonly Block[];
}

/** Something that happens at a moment of a gesture, in seconds from its beginning. */
export interface Moment {
  at: number;
  then: () => void;
}

/** What you do once, from beginning to end. You can't walk meanwhile. */
interface Doing {
  gesture: Gesture;
  passed: number;
  moments: Moment[];
  /** How fast you go forward, up to the first moment. */
  dash: number;
}

/** A chair, or anything else you do something at until you walk off. */
interface Settled {
  place: Pick<Place, "spot" | "lift" | "bounces">;
  poses: readonly Pose[];
  passed: number;
  until: number;
}

/** You. */
export class You {
  position: Point = COMING_IN;
  facing = Math.PI;
  /** What you hold on to with both hands, and so keep looking at. */
  holding: Point | null = null;
  /** With your revolver out. */
  isArmed = false;
  /** With somebody's computer in your arms. */
  isLoaded = false;
  #settled: Settled | null = null;
  #doing: Doing | null = null;
  #velocity: Point = { x: 0, z: 0 };
  readonly #fidgets: Fidgets;

  constructor(random: () => number) {
    this.#fidgets = new Fidgets(random);
  }

  get speed(): number {
    // Also when it doesn't get you anywhere.
    return this.#settled ? SPEED : Math.hypot(this.#velocity.x, this.#velocity.z);
  }

  get pose(): Pose {
    if (this.#doing) return this.#doing.gesture;
    if (this.#settled) return poseIn(this.#settled.poses, this.#settled.passed);
    if (this.holding || this.isLoaded) return this.speed > MOVING ? "haul" : "hold";
    if (this.isArmed) return this.speed > MOVING ? "prowl" : "aim";
    return this.speed > MOVING ? "run" : (this.#fidgets.now ?? "stand");
  }

  /** Of your feet, on top of a bed or a trampoline. */
  get height(): number {
    return this.#settled ? heightOn(this.#settled.place, this.position, this.#settled.passed) : 0;
  }

  /** On a chair, in a bed, at the punching bag. */
  get isSettled(): boolean {
    return this.#settled !== null;
  }

  get isBusy(): boolean {
    return this.#doing !== null;
  }

  /** How long you have been heaving something over your head, in seconds. */
  get swing(): number {
    return this.#doing?.gesture === "heave" ? this.#doing.passed : 0;
  }

  /** Whatever you were doing, you leave it at that. */
  breakOff(): void {
    this.#doing = null;
  }

  /** Without walking there. */
  standAt({ x, z, facing }: Spot): void {
    this.position = { x, z };
    this.facing = facing;
    this.#velocity = { x: 0, z: 0 };
    this.#settled = null;
  }

  /** On a chair, until you walk or do something. */
  sitAt(chair: Spot, pose: "sit" | "type" = "sit"): void {
    this.settleAt({ spot: chair, poses: [pose] });
  }

  /** The same for anything else you can do. It is over by itself after so many seconds. */
  settleAt({ poses = ["stand"], ...place }: Pick<Place, "spot" | "poses" | "lift" | "bounces">, until = Infinity): void {
    this.standAt(place.spot);
    this.#fidgets.stop();
    this.#settled = { place, poses, passed: 0, until };
  }

  perform(gesture: Gesture, facing: number, moments: Moment[], dash = 0): void {
    this.facing = facing;
    this.#settled = null;
    this.#fidgets.stop();
    this.#doing = { gesture, passed: 0, moments: [...moments], dash };
  }

  update(seconds: number, steering: Steering, room: Surroundings): void {
    if (this.#settled && Math.hypot(steering.x, steering.z) < MOVING) {
      this.#settled.passed += seconds;
      if (this.#settled.passed < this.#settled.until) return;
    }
    this.#settled = null;
    if (this.#doing) this.#goOn(this.#doing, seconds);
    else this.#walk(seconds, steering);
    this.position = slideAlong({ x: this.position.x + this.#velocity.x * seconds, z: this.position.z + this.#velocity.z * seconds }, room);
  }

  #goOn(doing: Doing, seconds: number): void {
    doing.passed += seconds;
    while (doing.moments[0] && doing.moments[0].at <= doing.passed) {
      doing.moments.shift()!.then();
      doing.dash = 0;
    }
    this.#velocity = { x: Math.sin(this.facing) * doing.dash, z: Math.cos(this.facing) * doing.dash };
    if (doing.passed >= GESTURES[doing.gesture]) this.#doing = null;
  }

  #walk(seconds: number, steering: Steering): void {
    const catchUp = Math.min(1, ACCELERATION * seconds);
    const speed = this.holding || this.isLoaded ? HAULING_SPEED : this.isArmed ? PROWLING_SPEED : SPEED;
    this.#velocity = {
      x: this.#velocity.x + (steering.x * speed - this.#velocity.x) * catchUp,
      z: this.#velocity.z + (steering.z * speed - this.#velocity.z) * catchUp,
    };
    const { x, z } = this.#velocity;
    const isMoving = this.speed > MOVING;
    if (this.holding) this.facing = turnTowards(this.facing, facingFrom(this.position, this.holding), TURNING_SPEED * seconds);
    else if (isMoving) this.facing = turnTowards(this.facing, Math.atan2(x, z), TURNING_SPEED * seconds);
    if (isMoving || this.holding || this.isLoaded || this.isArmed) this.#fidgets.stop();
    else this.#fidgets.update(seconds, HABITS);
  }
}

/** Pushes you out of whatever you walked into, so you slide along it instead of sticking. */
function slideAlong(to: Point, { floor, obstacles }: Surroundings): Point {
  let at = to;
  for (const block of obstacles) {
    const { x, z } = seenFrom(block, at);
    const [halfWidth, halfDepth] = [block.width / 2, block.depth / 2];
    const nearest = { x: clamp(x, -halfWidth, halfWidth), z: clamp(z, -halfDepth, halfDepth) };
    const away = Math.hypot(x - nearest.x, z - nearest.z);
    if (away >= RADIUS) continue;
    if (away > 0) {
      const push = RADIUS / away;
      at = placedAt(block, { x: nearest.x + (x - nearest.x) * push, z: nearest.z + (z - nearest.z) * push });
      continue;
    }
    // Right inside: out by the nearest side where there is nothing else.
    const exits: [number, Point][] = [
      [halfWidth + x, { x: -halfWidth - RADIUS, z }],
      [halfWidth - x, { x: halfWidth + RADIUS, z }],
      [halfDepth + z, { x, z: -halfDepth - RADIUS }],
      [halfDepth - z, { x, z: halfDepth + RADIUS }],
    ];
    const ways = exits.sort(([a], [b]) => a - b).map(([, exit]) => placedAt(block, exit)).filter((way) => isWithin(floor, way));
    at = ways.find((way) => obstacles.every((other) => other === block || distanceToBlock(other, way) > RADIUS - TOUCHING)) ?? ways[0] ?? at;
  }
  return at;
}
