interface Point {
  x: number;
  y: number;
}

/** Where the thumb came down and where it is now, in window pixels. */
export interface Push {
  from: Point;
  to: Point;
}

/** A finger always moves a little. This much, and it isn't a tap any more. */
const PUSH_STARTS_AT = 10;
/** Pushed this far, you go at full speed. */
const FULL_PUSH = 56;
const PIXELS_PER_NOTCH = 45;

/** Walking on a touch screen: put your thumb down anywhere and push. Two fingers zoom, and a tap is left to the room. */
export class Thumb {
  readonly #fingers = new Map<number, Push>();
  readonly #on: { push: (push: Push | null) => void; zoom: (notches: number) => void };

  constructor(surface: HTMLElement, on: { push: (push: Push | null) => void; zoom: (notches: number) => void }) {
    this.#on = on;
    surface.addEventListener("pointerdown", ({ pointerId, pointerType, clientX: x, clientY: y }) => {
      if (pointerType === "mouse") return;
      this.#fingers.set(pointerId, { from: { x, y }, to: { x, y } });
      this.#tell();
    });
    window.addEventListener("pointermove", ({ pointerId, clientX: x, clientY: y }) => {
      const finger = this.#fingers.get(pointerId);
      if (!finger) return;
      const apart = this.#apart();
      finger.to = { x, y };
      if (apart !== null) this.#on.zoom((apart - this.#apart()!) / PIXELS_PER_NOTCH);
      this.#tell();
    });
    for (const end of ["pointerup", "pointercancel"] as const) {
      window.addEventListener(end, ({ pointerId }) => {
        if (!this.#fingers.delete(pointerId)) return;
        // After a pinch the finger that stays is not suddenly pushing.
        for (const finger of this.#fingers.values()) finger.from = finger.to;
        this.#tell();
      });
    }
  }

  /** The same as the keyboard gives, but you can also go slowly. */
  steering(): { x: number; z: number } {
    const push = this.#push();
    if (!push) return { x: 0, z: 0 };
    const [x, z] = [push.to.x - push.from.x, push.to.y - push.from.y];
    const length = Math.max(FULL_PUSH, Math.hypot(x, z));
    return { x: x / length, z: z / length };
  }

  #push(): Push | null {
    const [finger, another] = this.#fingers.values();
    if (!finger || another) return null;
    return Math.hypot(finger.to.x - finger.from.x, finger.to.y - finger.from.y) < PUSH_STARTS_AT ? null : finger;
  }

  /** How far two fingers are from each other. */
  #apart(): number | null {
    const [one, two] = this.#fingers.values();
    return one && two ? Math.hypot(one.to.x - two.to.x, one.to.y - two.to.y) : null;
  }

  #tell(): void {
    const push = this.#push();
    this.#on.push(push && { ...push });
  }
}
