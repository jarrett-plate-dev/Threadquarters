import { rocketProgress, rocketsLaunched, type ShopState } from "@office/core";

const LIFTOFF_SECONDS = 7;

/** The rocket in the workshop. Every coin that comes in builds a bit of it, and when it is done it leaves. */
export class LaunchPad {
  #progress = 0;
  /** Null until somebody tells. */
  #launched: number | null = null;
  #since: number | null = null;

  /** From 0 to 1, and how many seconds ago it took off, if it did. */
  get rocket(): { progress: number; liftoff: number | null } {
    return { progress: this.#since === null ? this.#progress : 1, liftoff: this.#since };
  }

  /** Returns whether one takes off because of it. */
  hear(shop: Pick<ShopState, "earned">): boolean {
    const launched = rocketsLaunched(shop);
    const isDone = this.#launched !== null && launched > this.#launched;
    this.#launched = launched;
    this.#progress = rocketProgress(shop);
    if (isDone) this.#since = 0;
    return isDone;
  }

  update(seconds: number): void {
    if (this.#since === null) return;
    this.#since += seconds;
    if (this.#since >= LIFTOFF_SECONDS) this.#since = null;
  }
}
