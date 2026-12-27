import type { Agent } from "@office/core";
import type { Fighter } from "./fighter.ts";
import { Fidgets } from "./fidgets.ts";
import { Flight } from "./flight.ts";
import { distance, facingFrom, turnTowards, type Point, type Spot } from "./geometry.ts";
import { heightOn } from "./platform.ts";
import { Meltdown } from "./meltdown.ts";
import type { Mishap } from "./mishap.ts";
import { GESTURES, SEATED, poseIn, type Gesture, type Pose } from "./pose.ts";
import { followRoute } from "./route.ts";
import type { Place } from "./seating.ts";
import type { WayOut } from "./walls.ts";

/** Where their seat is. That moves along with the furniture. */
const HOME = "home";

/** In metres per second. */
const PACES = { walk: 1.7, run: 3.3, panic: 3.5 };
export type Gait = keyof typeof PACES;

/** Something that takes time. `done` runs at the moment it is finished. */
export type Errand = ({ do: "walk"; to: Spot | typeof HOME; gait: Gait } | { do: "gesture"; gesture: Gesture; left: number }) & { done: () => void };

export const walkTo = (to: Spot, done = () => {}, gait: Gait = "walk"): Errand => ({ do: "walk", to, gait, done });
export const goHome = (gait: Gait = "walk"): Errand => ({ do: "walk", to: HOME, gait, done: () => {} });
export const perform = (gesture: Gesture, done = () => {}): Errand => ({ do: "gesture", gesture, left: GESTURES[gesture], done });

/** A note goes on the whiteboard, a paper into the filing cabinet. */
export type Delivery = "note" | "paper";

const TURNING_SPEED = 9;
const ARRIVED = 0.05;
/** The part of a delivery's gesture that is still to come when the note sticks or the paper is in the drawer. */
const LETS_GO_WITH_LEFT = 0.45;

/** What goes with something you do. */
const TOOLS = { drink: "mug", sip: "mug", forge: "hammer", saw: "saw", weld: "torch", mix: "flask", browse: "book" } as const satisfies Partial<Record<Pose, string>>;
export type Tool = (typeof TOOLS)[keyof typeof TOOLS];
export const toolFor = (pose: Pose): Tool | null => (TOOLS as Partial<Record<Pose, Tool>>)[pose] ?? null;

/** How somebody with nothing to walk for behaves at their desk. */
const AT_WORK: Record<Agent["state"], Pose> = {
  working: "type",
  waiting: "raise-hand",
  failed: "raise-hand",
  finished: "lean-back",
  idle: "sit",
};

/** Whoever needs you keeps their hand up. */
const HABITS: Record<Agent["state"], readonly Gesture[]> = {
  working: ["stretch-seated", "drink"],
  waiting: [],
  failed: [],
  finished: ["drink", "stretch-seated"],
  idle: ["drink", "stretch-seated"],
};
const HABITS_STANDING: readonly Gesture[] = ["stretch"];

export interface Surroundings {
  /** Null when it isn't your turn yet. Then you ask again. */
  findPath: (from: Point, to: Point) => Point[] | null;
  random: () => number;
}

/** Something else than work, for a while. */
export interface Pastime {
  place: Place;
  /** The id of the piece it is at. */
  piece: string;
  /** Seconds, counted from when they are there. */
  left: number;
  over: () => void;
}

/** An agent as a person in the room: where they are and what they are up to. */
export class Person {
  agent: Agent;
  /** Their own place. */
  readonly place: Place;
  /** Where their work is, or where you have them for a meeting or a fight. */
  visiting: Place | null = null;
  pastime: Pastime | null = null;
  /** To you, so they stay where they are. */
  isListening = false;
  /** Because their computer is. */
  isAsleep = false;
  position: Point;
  facing: number;
  leaving = false;
  /** While they are being kicked out, until they are back on their chair. */
  flight: Flight | null = null;
  /** The same for when you shot them. */
  meltdown: Meltdown | null = null;
  /** While they stand in the ring. */
  bout: Fighter | null = null;
  /** What they still have to bring somewhere, and the spot they do it at. Notes first. */
  readonly deliveries = new Map<Delivery, Spot>();
  readonly #findPath: Surroundings["findPath"];
  readonly #fidgets: Fidgets;
  /** Seconds since they came to their seat. */
  #settled = 0;
  /** The last thing they were on top of. */
  #platform: Place;
  #errands: Errand[] = [];
  #path: Point[] | null = null;
  #protest: Errand | null = null;

  constructor(agent: Agent, place: Place, at: Spot, { findPath, random }: Surroundings) {
    this.agent = agent;
    this.place = this.#platform = place;
    this.position = { x: at.x, z: at.z };
    this.facing = at.facing;
    this.#findPath = findPath;
    this.#fidgets = new Fidgets(random);
  }

  /** Where they belong at the moment. */
  get seat(): Place {
    return this.pastime?.place ?? this.visiting ?? this.place;
  }

  get mishap(): Mishap | null {
    return this.flight ?? this.meltdown ?? this.bout;
  }

  get pose(): Pose {
    if (this.mishap) return this.mishap.pose;
    const errand = this.#errands[0];
    if (errand?.do === "walk") return errand.gait !== "walk" ? errand.gait : this.deliveries.size > 0 ? "carry" : "walk";
    if (errand) return errand.gesture;
    return this.#fidgets.now ?? this.#poseAtSeat;
  }

  /** While they are on their feet, also when those don't get them anywhere. */
  get speed(): number {
    const errand = this.#errands[0];
    return PACES[errand?.do === "walk" ? errand.gait : this.pose === "run" ? "run" : "walk"];
  }

  /** Of their feet. */
  get height(): number {
    return this.mishap ? this.mishap.height : heightOn(this.#platform, this.position, this.#settled);
  }

  /** At their seat, with nothing else on their mind. */
  get isSettled(): boolean {
    return this.#errands.length === 0 && this.mishap === null;
  }

  /** Because their desk is on fire. */
  get isPanicking(): boolean {
    const errand = this.#errands[0];
    return errand?.do === "walk" && errand.gait === "panic";
  }

  /** That was their computer. */
  get isProtesting(): boolean {
    return this.#protest !== null && this.#errands[0] === this.#protest;
  }

  get #poseAtSeat(): Pose {
    const { seated, desk, poses } = this.seat;
    if (poses) return poseIn(poses, this.#settled);
    if (!seated) return "stand";
    if (this.isAsleep) return desk === null ? "lean-back" : "sleep";
    const pose = AT_WORK[this.agent.state];
    // Only a desk has something to type on.
    return pose === "type" && desk === null ? "sit" : pose;
  }

  get inHand(): Delivery | Tool | null {
    if (this.mishap) return null;
    const tool = toolFor(this.pose);
    if (tool) return tool;
    const errand = this.#errands[0];
    if (errand?.do === "gesture" && errand.gesture !== "yell" && errand.left < GESTURES[errand.gesture] * LETS_GO_WITH_LEFT) return null;
    return this.deliveries.has("note") ? "note" : this.deliveries.has("paper") ? "paper" : null;
  }

  get isSeated(): boolean {
    return SEATED.has(this.pose);
  }

  /** Drops the old errands and does these, one after another. */
  send(...errands: Errand[]): void {
    this.#errands = errands;
    this.#path = null;
    this.#settled = 0;
    this.#fidgets.stop();
  }

  sendHome(): void {
    this.send(goHome());
  }

  /** Tells you how it is going. False when they are up to something else. */
  report(): boolean {
    if (!this.isSettled || this.isAsleep) return false;
    if (this.seat.seated) this.send(perform("report"));
    return true;
  }

  /** Tells you what they think of that, if they are there to see it. */
  protest(): void {
    if (!this.isSettled || this.isAsleep || this.seat !== this.place || !this.place.seated) return;
    this.#protest = perform("yell");
    this.send(this.#protest);
  }

  /** The furniture stands elsewhere, so the way they had in mind may be blocked. */
  lookAround(): void {
    this.#path = null;
  }

  /** Off they go. What they were up to is off; see OfficeSimulation for what they do when they are back. */
  launch(way: WayOut): void {
    this.flight = new Flight(this.position, way);
    this.send();
  }

  /** The same goes for this. */
  meltDown(): void {
    this.meltdown = new Meltdown({ ...this.position, facing: this.facing }, this.isSeated);
    this.send();
  }

  /** On their own chair again, as if nothing had happened. */
  land(): void {
    this.flight = this.meltdown = this.bout = null;
    this.standAt(this.place.spot);
  }

  /** Without walking there. */
  standAt({ x, z, facing }: Spot): void {
    this.position = { x, z };
    this.facing = facing;
  }

  update(seconds: number): void {
    if (this.mishap) {
      this.position = this.mishap.position;
      this.facing = this.mishap.facing;
      return;
    }
    if (this.seat.lift) this.#platform = this.seat;
    const errand = this.#errands[0];
    if (!errand) this.#stay(seconds);
    else if (errand.do === "walk") this.#walk(errand.to === HOME ? this.seat.spot : errand.to, PACES[errand.gait], seconds);
    else {
      errand.left -= seconds;
      if (errand.left <= 0) this.#finishErrand();
    }
  }

  #stay(seconds: number): void {
    // Also when somebody carries the desk around with them at it.
    const { spot, seated, poses } = this.seat;
    this.position = { x: spot.x, z: spot.z };
    this.facing = turnTowards(this.facing, spot.facing, TURNING_SPEED * seconds);
    this.#settled += seconds;
    this.#fidgets.update(seconds, this.isAsleep || poses ? [] : seated ? HABITS[this.agent.state] : HABITS_STANDING);
    if (!this.pastime || this.isListening) return;
    this.pastime.left -= seconds;
    if (this.pastime.left <= 0) this.pastime.over();
  }

  #finishErrand(): void {
    this.#path = null;
    this.#errands.shift()!.done();
  }

  #walk(to: Spot, speed: number, seconds: number): void {
    // Whoever is there already doesn't get up first.
    this.#path ??= distance(this.position, to) > ARRIVED ? this.#findPath(this.position, to) : [];
    if (!this.#path) return;
    this.position = followRoute(this.#path, this.position, speed * seconds);
    const corner = this.#path[0];
    if (corner) {
      this.facing = turnTowards(this.facing, facingFrom(this.position, corner), TURNING_SPEED * seconds);
      return;
    }
    if (distance(this.position, to) > ARRIVED) {
      // Their chair went for a walk itself.
      this.#path = null;
      return;
    }
    const isFacing = Math.abs(turnTowards(this.facing, to.facing, Infinity) - this.facing) < 0.05;
    this.facing = turnTowards(this.facing, to.facing, TURNING_SPEED * seconds);
    if (isFacing) this.#finishErrand();
  }
}
