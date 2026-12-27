import { Group, Mesh, type BufferGeometry, type Object3D } from "three";
import { merged, solid, type Part } from "../shared/shapes.ts";

/** What a pet is doing right now. The parts of a mood go smoothly from 0 to 1. */
export interface Motion {
  /** In seconds, since it came in. */
  time: number;
  /** In metres. */
  walked: number;
  walking: number;
  sitting: number;
  asleep: number;
  happy: number;
  /** In seconds, all together so far. For what goes at another pace in another mood: the time multiplied by a pace would jump with every change of it. */
  beenSitting: number;
  beenAsleep: number;
  beenHappy: number;
}

/** One animal, with its feet at 0 and its nose towards the camera. */
export interface PetModel {
  readonly object: Object3D;
  /** How high its head is, for what floats above it. */
  readonly tall: number;
  move: (motion: Motion) => void;
}

export const mix = (from: number, to: number, part: number): number => from + (to - from) * part;

/** From 0 to 1 and back, at a calm pace. */
export const breath = ({ time, beenAsleep }: Motion): number => (1 + Math.sin(time * 2.2 - beenAsleep * 0.7)) / 2;

/** Something that turns around the place where it is attached. */
export function joint(x: number, y: number, z: number, ...parts: Object3D[]): Group {
  const group = new Group().add(...parts);
  group.position.set(x, y, z);
  return group;
}

export const body = (parts: readonly Part[]): Mesh<BufferGeometry> => solid(merged(parts)) as Mesh<BufferGeometry>;
