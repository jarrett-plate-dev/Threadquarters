import { Path, Shape, Vector2 } from "three";
import type { Hole } from "@office/core";
import { repeatableRandom } from "../shared/canvasTexture.ts";

/** What somebody leaves in a wall, arms up: the right half, from between the legs to the top of the head. */
const HALF_PERSON: [number, number][] = [
  [0, 0.62], [0.18, 0.02], [0.4, 0], [0.38, 0.13], [0.29, 0.6], [0.25, 0.86], [0.22, 1.06], [0.25, 1.28],
  [0.46, 1.46], [0.55, 1.6], [0.5, 1.73], [0.4, 1.69], [0.24, 1.52], [0.1, 1.55],
  [0.16, 1.64], [0.18, 1.76], [0.13, 1.88], [0, 1.93],
];
const PERSON = [...HALF_PERSON, ...HALF_PERSON.slice(1, -1).reverse().map(([x, y]): [number, number] => [-x, y])].map(([x, y]) => new Vector2(x, y - 0.96));
/** Of the middle, above the floor. */
const HEIGHT = { person: 1.16, kick: 0.95 };

/** A hole, seen on its wall: how far along, and how high. */
export interface Outline {
  middle: Vector2;
  points: Vector2[];
}

/** `along` is measured to the right, as you look at the wall. */
export function outlineOf(hole: Hole & { shape: "person" | "kick" }, along: number, open: number): Outline {
  const middle = new Vector2(along, HEIGHT[hole.shape]);
  const points = hole.shape === "person" ? PERSON : ragged(hole.along);
  return { middle, points: points.map((point) => point.clone().multiplyScalar(open).add(middle)) };
}

function ragged(seed: number): Vector2[] {
  const random = randomFrom(seed);
  const corners = 13;
  return Array.from({ length: corners }, (_, index) => {
    const angle = ((index + random() * 0.5) / corners) * 2 * Math.PI;
    const reach = 0.26 + random() * 0.15;
    return new Vector2(Math.cos(angle) * reach, Math.sin(angle) * reach);
  });
}

/** Chipped plaster around it. */
export function rimOf({ middle, points }: Outline, seed: number): Shape {
  const random = randomFrom(seed + 1);
  const outer = points.map((point) => point.clone().sub(middle).multiplyScalar(1.07 + random() * 0.14).add(middle));
  const rim = new Shape(outer);
  rim.holes.push(new Path(points));
  return rim;
}

/** The same on every visit, for the same hole. */
export const randomFrom = (seed: number): (() => number) => repeatableRandom(Math.round((seed + 100) * 1000));
