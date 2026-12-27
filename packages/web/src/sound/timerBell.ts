import type { Timer } from "@office/core";
import type { Play } from "./sounds.ts";

/** Rings when your timer starts and when it is over, also while you look at another tab. */
export class TimerBell {
  readonly #play: Play;
  /** Undefined until the first time: how you find the timer is nothing to ring about. */
  #before: Timer | null | undefined;

  constructor(play: Play) {
    this.#play = play;
  }

  hear(timer: Timer | null): void {
    const before = this.#before;
    this.#before = timer;
    if (before === undefined || timer === null) return;
    if (timer.isOver && !before?.isOver) this.#play("timer-over");
    if (!timer.isOver && timer.startedAt !== before?.startedAt) this.#play("timer-start");
  }
}
