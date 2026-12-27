import { Sprite, SpriteMaterial } from "three";
import { once } from "../shared/shapes.ts";
import { paintable } from "../shared/canvasTexture.ts";

const PIXELS = 128;
const SIZE = 0.26;

const heartPaint = once(() => {
  const { texture, paint } = paintable(PIXELS, PIXELS);
  paint.translate(PIXELS / 2, PIXELS / 2 + 6);
  paint.beginPath();
  paint.moveTo(0, 46);
  paint.bezierCurveTo(-74, -4, -46, -60, 0, -26);
  paint.bezierCurveTo(46, -60, 74, -4, 0, 46);
  paint.lineWidth = 12;
  paint.lineJoin = "round";
  paint.strokeStyle = "#4d0f1a";
  paint.stroke();
  paint.fillStyle = "#e8415a";
  paint.fill();
  paint.fillStyle = "rgb(255 235 235 / 0.85)";
  paint.beginPath();
  paint.ellipse(-24, -20, 9, 6, -0.7, 0, 2 * Math.PI);
  paint.fill();
  return new SpriteMaterial({ map: texture, toneMapped: false, depthWrite: false });
});

/** Above the head of somebody who is happy. */
export class Heart {
  readonly object = new Sprite(heartPaint());
  readonly #height: number;

  /** Above the floor. */
  constructor(height: number) {
    this.#height = height;
    this.object.visible = false;
  }

  /** `size` goes from 0 to 1. */
  update(time: number, size: number): void {
    this.object.visible = size > 0.02;
    this.object.position.set(Math.sin(time * 2.3) * 0.03, this.#height + Math.sin(time * 3.1) * 0.03, 0);
    this.object.scale.setScalar(Math.max(0.01, SIZE * size * (1 + 0.12 * Math.sin(time * 9))));
  }
}
