const STEPS: Record<string, [x: number, z: number]> = {
  KeyW: [0, -1],
  ArrowUp: [0, -1],
  KeyS: [0, 1],
  ArrowDown: [0, 1],
  KeyA: [-1, 0],
  ArrowLeft: [-1, 0],
  KeyD: [1, 0],
  ArrowRight: [1, 0],
};

const isTyping = (target: EventTarget | null): boolean => target instanceof HTMLElement && target.closest("input, textarea, select") !== null;

/** Which way you push, and the keys that do something. */
export class Keyboard {
  readonly #held = new Set<string>();

  /** What each key does, by its name on the board, like "KeyE". Only Escape also works while you type. */
  constructor(keys: Readonly<Record<string, () => void>>) {
    window.addEventListener("keydown", (event) => {
      const { code, target, repeat, ctrlKey, metaKey, altKey } = event;
      if (code !== "Escape" && (isTyping(target) || ctrlKey || metaKey || altKey)) return;
      if (code in STEPS) this.#held.add(code);
      if (!(code in keys) || repeat) return;
      // Otherwise the letter ends up in the text box that opens.
      event.preventDefault();
      keys[code]!();
    });
    window.addEventListener("keyup", ({ code }) => this.#held.delete(code));
    window.addEventListener("blur", () => this.#held.clear());
  }

  /** At most 1 long, so walking diagonally is not faster. */
  steering(): { x: number; z: number } {
    let [x, z] = [0, 0];
    for (const code of this.#held) {
      x += STEPS[code]![0];
      z += STEPS[code]![1];
    }
    const length = Math.hypot(x, z);
    return length > 1 ? { x: x / length, z: z / length } : { x, z };
  }
}
