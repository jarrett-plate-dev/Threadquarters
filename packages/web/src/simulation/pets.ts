import type { Point } from "./geometry.ts";

/** An animal, or what comes close to one. */
export interface Pet {
  id: "cat" | "dog" | "duck" | "robot-vacuum" | "dinosaur";
  position: Point;
  facing: number;
  /** Of its feet. */
  height: number;
  /** In metres per second. */
  speed: number;
  mood: "stands" | "sits" | "sleeps" | "happy";
}
