import type { GoodId } from "@office/core";
import { clamp, distance, distanceToBlock, facingFrom, turnTowards, type Block, type Point } from "./geometry.ts";
import { HABITS, LONGEST_LEASH, type Sight, type Whim } from "./petHabits.ts";
import type { Pet } from "./pets.ts";
import { followRoute } from "./route.ts";

const TURNING_SPEED = 7;
const ARRIVED = 0.05;
/** This close to where it wants to be up, it jumps. */
const JUMPS_FROM = 0.7;
const LIKES_IT_FOR = 2.6;
const VACUUM = { pace: 0.55, turnsFor: 0.7 };
/** From the middle of any of them to its side. */
const RADIUS = 0.24;
const GETS_OUT = 2.5;
/** You buy it and there it is, close to you. */
const NEARBY = 2.5;

interface Habitat {
  see: () => Omit<Sight, "somewhere" | "random" | "isClear">;
  obstacles: () => readonly Block[];
  findPath: (from: Point, to: Point) => Point[];
  /** Any free piece of floor, or one not too far from there. */
  somewhere: (near?: { point: Point; within: number }) => Point;
  random: () => number;
}

interface Animal extends Pet {
  whim: Whim | null;
  path: Point[];
  /** Seconds it stays as it is. */
  left: number;
}

/** The pets you bought, and what they are up to. */
export class Menagerie {
  readonly #habitat: Habitat;
  readonly #animals = new Map<Pet["id"], Animal>();

  constructor(habitat: Habitat) {
    this.#habitat = habitat;
  }

  get pets(): readonly Pet[] {
    return [...this.#animals.values()];
  }

  /** Tells which of them weren't there yet. `isNew` when you just bought them, so they come in where you can see it. */
  own(goods: readonly GoodId[], isNew: boolean): Pet[] {
    const { you } = this.#habitat.see();
    return goods.filter(isPet).filter((id) => !this.#animals.has(id)).map((id) => {
      const position = this.#habitat.somewhere(isNew ? { point: you.position, within: NEARBY } : undefined);
      const animal: Animal = { id, position, facing: 0, height: 0, speed: 0, mood: "stands", whim: null, path: [], left: 2 };
      this.#animals.set(id, animal);
      return animal;
    });
  }

  near(you: Point, reach: number): Pet | null {
    const away = ({ position }: Pet) => distance(position, you);
    return this.pets.filter((pet) => away(pet) < reach).sort((a, b) => away(a) - away(b))[0] ?? null;
  }

  /** It stops whatever it was doing for this. */
  stroke({ id }: Pet): void {
    const animal = this.#animals.get(id)!;
    Object.assign(animal, { mood: "happy", speed: 0, whim: null, path: [], left: LIKES_IT_FOR });
  }

  /** The furniture moved: whatever they were on or on their way to may be somewhere else. */
  lookAround(): void {
    for (const animal of this.#animals.values()) {
      if (animal.whim || animal.height !== 0) Object.assign(animal, { whim: null, path: [], left: 0 });
      else if (!this.#isClear(animal.position)) this.#getOut(animal);
    }
  }

  update(seconds: number): void {
    for (const animal of this.#animals.values()) {
      if (animal.whim) this.#pursue(animal, animal.whim, seconds);
      else if (animal.id === "robot-vacuum") this.#clean(animal, seconds);
      else this.#idle(animal, seconds);
    }
  }

  #idle(animal: Animal, seconds: number): void {
    animal.left -= seconds;
    const { you } = this.#habitat.see();
    const isLeftBehind = animal.id === "dog" && animal.mood !== "happy" && distance(animal.position, you.position) > LONGEST_LEASH;
    if (animal.left > 0 && !isLeftBehind) return;
    // You stand around a lot. It might as well lie down.
    if (animal.id === "dog" && !isLeftBehind) return void Object.assign(animal, { mood: "sleeps", left: Infinity });
    const { random, somewhere } = this.#habitat;
    animal.whim = HABITS[animal.id as keyof typeof HABITS]({ ...this.#habitat.see(), random, somewhere, isClear: (floor) => this.#isClear(floor) }, animal.position);
    animal.path = this.#habitat.findPath(animal.position, animal.whim.to);
    animal.mood = "stands";
  }

  #pursue(animal: Animal, { to, pace, mood, seconds: stays, height = 0 }: Whim, seconds: number): void {
    animal.speed = pace;
    animal.position = followRoute(animal.path, animal.position, pace * seconds);
    const isUp = 1 - clamp(distance(animal.position, to) / JUMPS_FROM, 0, 1);
    // Off whatever it was on, or up on something else.
    animal.height = Math.max(height * isUp, animal.height - 3 * seconds);
    const corner = animal.path[0];
    animal.facing = turnTowards(animal.facing, corner ? facingFrom(animal.position, corner) : to.facing, TURNING_SPEED * seconds);
    if (corner || distance(animal.position, to) > ARRIVED) return;
    Object.assign(animal, { mood, height, speed: 0, left: stays, whim: null });
  }

  /** Straight on until it bumps into something. Then it thinks, and tries another way. */
  #clean(animal: Animal, seconds: number): void {
    animal.left -= seconds;
    if (animal.left > 0) {
      animal.speed = 0;
      if (animal.mood !== "happy") animal.facing += TURNING_SPEED * 0.4 * seconds;
      return;
    }
    animal.mood = "stands";
    animal.speed = VACUUM.pace;
    const { x, z } = animal.position;
    const next = { x: x + Math.sin(animal.facing) * VACUUM.pace * seconds, z: z + Math.cos(animal.facing) * VACUUM.pace * seconds };
    if (this.#isClear(next)) animal.position = next;
    else if (!this.#isClear(animal.position)) this.#getOut(animal);
    else animal.left = VACUUM.turnsFor * (0.6 + this.#habitat.random());
  }

  /** Something was put down on top of it. Straight out from under it, and quick. */
  #getOut(animal: Animal): void {
    const to = { ...this.#habitat.somewhere({ point: animal.position, within: NEARBY }), facing: animal.facing };
    Object.assign(animal, { whim: { to, pace: GETS_OUT, mood: "stands", seconds: 1 }, path: [to], mood: "stands" });
  }

  #isClear(floor: Point): boolean {
    return this.#habitat.obstacles().every((block) => distanceToBlock(block, floor) > RADIUS);
  }
}

const isPet = (id: GoodId): id is Pet["id"] => id in HABITS || id === "robot-vacuum";
