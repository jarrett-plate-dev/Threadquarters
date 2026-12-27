import type { Spot } from "./geometry.ts";
import type { Mishap } from "./mishap.ts";
import type { Pose } from "./pose.ts";

const SECONDS = { jamming: 0.95, "in pieces": 1.5, over: Infinity };
type Phase = keyof typeof SECONDS;

/** Hit by your revolver, and a robot after all: it jams, falls to pieces, and is back on its chair before you know it. */
export class Meltdown implements Mishap {
  readonly position: Spot;
  readonly facing: number;
  readonly pose: Pose;
  readonly height = 0;
  #phase: Phase = "jamming";
  #time = 0;

  constructor(at: Spot, isSeated: boolean) {
    this.position = at;
    this.facing = at.facing;
    this.pose = isSeated ? "glitch-seated" : "glitch";
  }

  get phase(): Phase {
    return this.#phase;
  }

  get size(): number {
    return this.#phase === "jamming" ? 1 : 0;
  }

  /** Returns the phase it came into, or null while it goes on as it was. */
  update(seconds: number): Phase | null {
    this.#time += seconds;
    if (this.#time < SECONDS[this.#phase]) return null;
    this.#time = 0;
    this.#phase = this.#phase === "jamming" ? "in pieces" : "over";
    return this.#phase;
  }
}
