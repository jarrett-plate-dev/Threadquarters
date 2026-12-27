import { Group, type Mesh, type Object3D } from "three";
import { breath, joint, mix, type Motion } from "./petModel.ts";

interface Build {
  /** Drawn from the hips, which are at 0, towards the shoulders. */
  torso: Mesh;
  /** Around the middle of the head. */
  head: Object3D;
  headAt: { y: number; z: number };
  tail: Object3D;
  tailAt: { y: number; z: number };
  /** From the hip down. */
  leg: () => Mesh;
  legLength: number;
  /** From the hips to the shoulders. */
  back: number;
  /** Between the legs, half of it. */
  aside: number;
  /** How high the belly is when it lies down. */
  liesAt: number;
  /** How far it goes with one step of each leg. */
  stride: number;
}

const SITS_UP = 0.82;
const SWING = 0.62;

/** What a cat and a dog have in common: how they walk, sit and lie down. */
export class FourLegs {
  readonly object = new Group();
  readonly #build: Build;
  readonly #torso: Group;
  readonly #head: Group;
  readonly #front: Group[];
  readonly #hind: Group[];

  constructor(build: Build) {
    this.#build = build;
    const { aside, back, leg, torso, tail, tailAt, head, headAt } = build;
    this.#front = [-1, 1].map((side) => joint(side * aside, 0, back, leg()));
    this.#hind = [-1, 1].map((side) => joint(side * aside, 0, 0, leg()));
    this.#head = joint(0, headAt.y, headAt.z, head);
    this.#torso = joint(0, 0, -back / 2, torso, this.#head, joint(0, tailAt.y, tailAt.z, tail), ...this.#front, ...this.#hind);
    this.object.add(this.#torso);
  }

  move(motion: Motion): void {
    const { legLength, back, liesAt, stride, headAt } = this.#build;
    const { walked, walking, asleep, time, happy } = motion;
    const sitting = motion.sitting * (1 - asleep);
    const step = (walked / stride) * 2 * Math.PI;

    const lean = -SITS_UP * sitting;
    const hips = mix(mix(legLength, legLength * 0.52, sitting), liesAt, asleep);
    const shoulders = hips - Math.sin(lean) * back;
    this.#torso.position.y = hips + Math.abs(Math.sin(step)) * walking * legLength * 0.12;
    this.#torso.rotation.x = lean;
    const swell = 1 + breath(motion) * mix(0.012, 0.06, asleep);
    this.#torso.scale.set(swell, swell, 1);

    const pose = (leg: Group, height: number, phase: number) => {
      // Stretched out in front when it lies down.
      leg.rotation.x = -lean + Math.sin(step + phase) * SWING * walking - 1.42 * asleep;
      leg.scale.y = mix(height / legLength, 0.85, asleep);
    };
    this.#front.forEach((leg, side) => pose(leg, shoulders, side * Math.PI));
    this.#hind.forEach((leg, side) => pose(leg, hips, (1 - side) * Math.PI));

    this.#head.rotation.x = -lean * 0.92 + 0.16 * asleep + Math.sin(step * 2) * 0.05 * walking;
    this.#head.rotation.z = Math.sin(time * 0.7) * 0.09 * (1 - asleep) + Math.sin(time * 9) * 0.08 * happy;
    this.#head.position.y = mix(headAt.y, headAt.y * 0.42, asleep);
  }
}
