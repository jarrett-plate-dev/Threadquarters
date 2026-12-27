import { Group, Sprite } from "three";
import { headStarPaint } from "./pictures.ts";

const COUNT = 4;
const RADIUS = 0.24;
const TURNS_PER_SECOND = 0.8;
/** Above a seated head. */
const HEIGHT = 1.42;

/** They go round the head of somebody who has just landed. */
export class HeadStars {
  readonly object = new Group();
  readonly #paint = headStarPaint();
  #turn = 0;

  constructor() {
    this.object.position.y = HEIGHT;
    this.object.visible = false;
    for (let index = 0; index < COUNT; index++) {
      const star = new Sprite(this.#paint);
      star.scale.setScalar(0.13);
      this.object.add(star);
    }
  }

  update(seconds: number, isDizzy: boolean): void {
    this.object.visible = isDizzy;
    if (!isDizzy) return;
    this.#turn += seconds * TURNS_PER_SECOND;
    this.object.children.forEach((star, index) => {
      const angle = (this.#turn + index / COUNT) * 2 * Math.PI;
      star.position.set(Math.cos(angle) * RADIUS, Math.sin(angle * 2) * 0.03, Math.sin(angle) * RADIUS);
    });
  }

  dispose(): void {
    this.#paint.dispose();
  }
}
