import { Group } from "three";
import type { Pet } from "../../simulation/pets.ts";
import { approach } from "../shared/easing.ts";
import { buildCat } from "./cat.ts";
import { buildDinosaur } from "./dinosaur.ts";
import { buildDog } from "./dog.ts";
import { buildDuck } from "./duck.ts";
import { Heart } from "./heart.ts";
import type { Motion, PetModel } from "./petModel.ts";
import { buildRobotVacuum } from "./robotVacuum.ts";

const BUILD: Record<Pet["id"], () => PetModel> = { cat: buildCat, dog: buildDog, duck: buildDuck, "robot-vacuum": buildRobotVacuum, dinosaur: buildDinosaur };

/** How it comes in: from this high, in this time. */
const DROP = { from: 2.6, seconds: 1.1 };
const HOPS = { high: 0.17, perSecond: 2.1 };
/** From one mood to the next, and from standing still to walking. */
const CHANGE = 7;
/** In metres per second. Below this it takes smaller steps. */
const REAL_STEPS = 0.35;

/** Every pet in the office, wherever it is. */
export class PetModels {
  readonly object = new Group();
  readonly #figures = new Map<Pet["id"], Figure>();

  update(seconds: number, pets: readonly Pet[]): void {
    for (const [id, figure] of this.#figures) {
      if (pets.some((pet) => pet.id === id)) continue;
      figure.object.removeFromParent();
      this.#figures.delete(id);
    }
    for (const pet of pets) (this.#figures.get(pet.id) ?? this.#letIn(pet.id)).update(seconds, pet);
  }

  #letIn(id: Pet["id"]): Figure {
    const figure = new Figure(BUILD[id]());
    this.#figures.set(id, figure);
    this.object.add(figure.object);
    return figure;
  }
}

class Figure {
  readonly object = new Group();
  readonly #model: PetModel;
  /** What hops, without the heart. */
  readonly #hopping = new Group();
  readonly #heart: Heart;
  readonly #motion: Motion = { time: 0, walked: 0, walking: 0, sitting: 0, asleep: 0, happy: 0, beenSitting: 0, beenAsleep: 0, beenHappy: 0 };

  constructor(model: PetModel) {
    this.#model = model;
    this.#heart = new Heart(model.tall + 0.24);
    this.#hopping.add(model.object);
    this.object.add(this.#hopping, this.#heart.object);
  }

  update(seconds: number, { position, facing, height, speed, mood }: Pet): void {
    const motion = this.#motion;
    const towards = (from: number, isSo: boolean) => approach(from, isSo ? 1 : 0, CHANGE, seconds);
    motion.time += seconds;
    motion.walked += speed * seconds;
    motion.walking = approach(motion.walking, Math.min(1, speed / REAL_STEPS), CHANGE, seconds);
    motion.sitting = towards(motion.sitting, mood === "sits");
    motion.asleep = towards(motion.asleep, mood === "sleeps");
    motion.happy = towards(motion.happy, mood === "happy");
    motion.beenSitting += motion.sitting * seconds;
    motion.beenAsleep += motion.asleep * seconds;
    motion.beenHappy += motion.happy * seconds;
    this.#model.move(motion);

    const { time, happy } = motion;
    const hop = Math.abs(Math.sin(time * HOPS.perSecond * Math.PI)) * happy;
    const above = dropped(time / DROP.seconds);
    this.object.position.set(position.x, height + DROP.from * above, position.z);
    this.object.rotation.y = facing;
    this.#hopping.position.y = HOPS.high * hop;
    // Flat for a moment whenever it lands.
    const squash = 0.16 * happy * (1 - Math.min(1, hop * 3)) + 0.3 * landing(time / DROP.seconds);
    this.#hopping.scale.set(1 + squash * 0.6, 1 - squash, 1 + squash * 0.6);
    this.#heart.update(time, happy);
  }
}

/** The part of the way where it touches the floor, once for each bounce, and how high it goes after it. */
const BOUNCES = [
  { at: 0.42, until: 0.74, high: 0.2 },
  { at: 0.74, until: 0.93, high: 0.05 },
] as const;

/** Falls from 1 to 0 and jumps up twice, lower each time. */
function dropped(part: number): number {
  if (part >= 1) return 0;
  const [first] = BOUNCES;
  if (part < first.at) return 1 - (part / first.at) ** 2;
  const bounce = BOUNCES.find(({ until }) => part < until);
  if (!bounce) return 0;
  const way = (part - bounce.at) / (bounce.until - bounce.at);
  return bounce.high * 4 * way * (1 - way);
}

/** 1 at the moment it hits the floor. */
const landing = (part: number): number => (part >= 1 ? 0 : BOUNCES.reduce((most, { at }) => Math.max(most, 1 - Math.abs(part - at) / 0.09), 0));
