import type { Point } from "./geometry.ts";
import type { Pose } from "./pose.ts";

/** Something you did to somebody. As long as it lasts it decides where they are and what they look like. */
export interface Mishap {
  readonly pose: Pose;
  readonly position: Point;
  readonly facing: number;
  /** Of their feet. */
  readonly height: number;
  /** 1 is life size, 0 is gone. */
  readonly size: number;
}
