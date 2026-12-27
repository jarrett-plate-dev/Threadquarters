import { GESTURES, type Gesture } from "./pose.ts";

const SHORTEST_PAUSE = 25;
const LONGEST_PAUSE = 90;

/** The small things people do now and then, so nobody sits there like a statue. */
export class Fidgets {
  readonly #random: () => number;
  #pause: number;
  #now: { gesture: Gesture; left: number } | null = null;

  /** `random` gives numbers from 0 up to 1. */
  constructor(random: () => number) {
    this.#random = random;
    this.#pause = this.#nextPause();
  }

  get now(): Gesture | null {
    return this.#now?.gesture ?? null;
  }

  update(seconds: number, habits: readonly Gesture[]): void {
    if (this.#now) {
      this.#now.left -= seconds;
      if (this.#now.left <= 0) this.stop();
      return;
    }
    this.#pause -= seconds;
    if (this.#pause > 0 || habits.length === 0) return;
    const gesture = habits[Math.floor(this.#random() * habits.length)]!;
    this.#now = { gesture, left: GESTURES[gesture] };
  }

  stop(): void {
    this.#now = null;
    this.#pause = this.#nextPause();
  }

  #nextPause(): number {
    return SHORTEST_PAUSE + this.#random() * (LONGEST_PAUSE - SHORTEST_PAUSE);
  }
}
