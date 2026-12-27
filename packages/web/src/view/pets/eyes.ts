import { Group, Mesh } from "three";
import { ball, rod, type Part, type Triple } from "../shared/shapes.ts";
import { body, type Motion } from "./petModel.ts";

interface EyeLook {
  /** The right one. The left one mirrors it. */
  at: Triple;
  radius: number;
  /** Around the pupil. */
  iris?: string;
  /** How wide the pupil is, as a part of how high it is. A cat's is narrow. */
  narrow?: number;
}

/** Every so many seconds, for this long. */
const BLINK = { every: 3.7, seconds: 0.13 };

/** A line that hangs down in the middle. */
export function shutEye([x, y, z]: Triple, radius: number): Part[] {
  const steps = 5;
  const at = (step: number): Triple => {
    const angle = (step / steps) * Math.PI;
    return [x - Math.cos(angle) * radius, y - Math.sin(angle) * radius * 0.6, z + Math.sin(angle) * radius * 0.25];
  };
  return Array.from({ length: steps }, (_, step) => rod("#1b1517", radius * 0.17, at(step), at(step + 1), { sides: 5 }));
}

/** Two big ones that look up a little, so you see them from above. They blink, and close when it sleeps. */
export class Eyes {
  readonly object = new Group();
  readonly #open: Mesh;
  readonly #closed: Mesh;

  constructor({ at: [x, y, z], radius, iris = "#14151a", narrow = 1 }: EyeLook) {
    // Each circle lies a little further out than the one before it, in the direction the eye looks.
    const layer = (side: number, color: string, size: Triple, out: number, aside = 0, up = 0) =>
      ball(color, size, [side * x + aside, y + up + radius * out * 0.42, z + radius * out * 0.9], { turn: [-0.42, 0, 0], sides: 14 });
    this.#open = body(
      [-1, 1].flatMap((side) => [
        layer(side, "#f4f0e6", [radius, radius, radius * 0.8], 0),
        layer(side, iris, [radius * 0.74, radius * 0.74, radius * 0.3], 0.62),
        layer(side, "#101116", [radius * 0.5 * narrow, radius * 0.58, radius * 0.24], 0.74),
        layer(side, "#ffffff", [radius * 0.18, radius * 0.18, radius * 0.1], 0.98, radius * 0.2, radius * 0.24),
      ]),
    );
    this.#closed = body([-1, 1].flatMap((side) => shutEye([side * x, y + radius * 0.15, z + radius * 0.62], radius * 0.85)));
    for (const eyes of [this.#open, this.#closed]) eyes.castShadow = false;
    this.object.add(this.#open, this.#closed);
  }

  update({ time, asleep }: Motion): void {
    const isShut = asleep > 0.5 || time % BLINK.every < BLINK.seconds;
    this.#open.visible = !isShut;
    this.#closed.visible = isShut;
  }
}
