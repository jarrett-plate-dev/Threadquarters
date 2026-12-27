import type { Spot } from "./geometry.ts";
import type { Mishap } from "./mishap.ts";
import { GESTURES, type Gesture, type Pose } from "./pose.ts";

/** Somebody in the ring. As long as the fight lasts, it decides where they are and what they do. */
export class Fighter implements Mishap {
  position: Spot;
  height = 0;
  readonly size = 1;
  /** What they do in between. */
  stance: Pose = "guard";
  #gesture: { name: Gesture; left: number } | null = null;

  constructor(at: Spot) {
    this.position = at;
  }

  get facing(): number {
    return this.position.facing;
  }

  get pose(): Pose {
    return this.#gesture?.name ?? this.stance;
  }

  perform(gesture: Gesture): void {
    this.#gesture = { name: gesture, left: GESTURES[gesture] };
  }

  update(seconds: number): void {
    if (!this.#gesture) return;
    this.#gesture.left -= seconds;
    if (this.#gesture.left <= 0) this.#gesture = null;
  }
}
