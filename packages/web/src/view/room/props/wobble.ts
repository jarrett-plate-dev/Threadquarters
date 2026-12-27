/** The longest step it takes at once. After a hiccup of the browser it would fly off otherwise. */
const STEP = 1 / 30;

/** Swings back to where it hung, less and less. */
export class Wobble {
  readonly #pull: number;
  readonly #drag: number;
  #at = 0;
  #speed = 0;

  /** A stronger pull swings faster, more drag stops it sooner. */
  constructor(pull: number, drag: number) {
    this.#pull = pull;
    this.#drag = drag;
  }

  push(speed: number): void {
    this.#speed += speed;
  }

  /** How far it is from the middle now. */
  update(seconds: number): number {
    const step = Math.min(seconds, STEP);
    this.#speed -= (this.#pull * this.#at + this.#drag * this.#speed) * step;
    this.#at += this.#speed * step;
    return this.#at;
  }
}
