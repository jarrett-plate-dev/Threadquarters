import { MeshStandardMaterial, type Texture } from "three";
import { paintable, repeatableRandom } from "../../shared/canvasTexture.ts";
import { laidOut } from "./patterns.ts";

/** A plank is this many times as long as it is wide. */
const LONG = 5;
/** Pixels across a plank. */
const WIDE = 100;
const PLANK_METRES = 0.15;

/** The warm floor of the break room. */
export const herringbone = (): MeshStandardMaterial => new MeshStandardMaterial({ map: planks(), roughness: 0.62 });

function planks(): Texture {
  const count = LONG * 2;
  const painting = paintable(count * WIDE, count * WIDE);
  const { paint } = painting;
  const random = repeatableRandom(9);
  for (let row = 0; row < count; row++) {
    const looks = Array.from({ length: 2 }, () => ({ hue: 23 + random() * 8, light: 20 + random() * 10, grain: random() }));
    // One that lies and one that stands, each a step further than in the row above.
    for (const x of [row - count, row]) plank(paint, x * WIDE, row * WIDE, false, looks[0]!);
    for (const x of [row - 1, row - 1 + count]) for (const y of [row, row - count]) plank(paint, x * WIDE, y * WIDE, true, looks[1]!);
  }
  const texture = laidOut(painting, count * PLANK_METRES);
  texture.rotation = Math.PI / 4;
  return texture;
}

function plank(paint: CanvasRenderingContext2D, x: number, y: number, isUpright: boolean, { hue, light, grain }: { hue: number; light: number; grain: number }): void {
  const length = LONG * WIDE;
  paint.save();
  paint.translate(x, y);
  if (isUpright) paint.transform(0, 1, 1, 0, 0, 0);
  paint.fillStyle = `hsl(${hue} 52% ${light}%)`;
  paint.fillRect(0, 0, length, WIDE);
  paint.lineWidth = 2;
  for (let line = 0; line < 6; line++) {
    const height = WIDE * (0.1 + ((line + grain) / 6) * 0.85);
    const bend = Math.sin(grain * 40 + line * 2) * 12;
    paint.strokeStyle = `hsl(${hue - 6} 50% ${light - 9}% / ${0.25 + 0.35 * Math.abs(Math.sin(line * 5 + grain * 9))})`;
    paint.beginPath();
    paint.moveTo(0, height);
    paint.bezierCurveTo(length * 0.3, height + bend, length * 0.7, height - bend, length, height);
    paint.stroke();
  }
  paint.fillStyle = `hsl(${hue + 6} 55% ${light + 14}% / 0.5)`;
  paint.fillRect(0, 3, length, 3);
  paint.strokeStyle = "rgb(24 13 7 / 0.85)";
  paint.lineWidth = 5;
  paint.strokeRect(0, 0, length, WIDE);
  paint.restore();
}
