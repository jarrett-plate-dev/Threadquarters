/** Something that has to happen soon after each change, but not for every single change in a burst. */
export class AtMostEvery {
  readonly #ms: number;
  readonly #action: () => void;
  #pending: NodeJS.Timeout | null = null;

  constructor(ms: number, action: () => void) {
    this.#ms = ms;
    this.#action = action;
  }

  ask(): void {
    this.#pending ??= setTimeout(() => {
      this.#pending = null;
      this.#action();
    }, this.#ms);
  }

  stop(): void {
    if (this.#pending) clearTimeout(this.#pending);
    this.#pending = null;
  }
}
