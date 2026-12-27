/** What the painters of floors, walls and carpets have in common. */
import { RepeatWrapping, type Texture } from "three";
import type { Painting } from "../../shared/canvasTexture.ts";

/** Repeats a drawing that shows this many metres, on something with one unit of drawing for each metre. */
export function laidOut({ texture }: Painting, across: number, high = across): Texture {
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.repeat.set(1 / across, 1 / high);
  return texture;
}

/** Draws something so that whatever sticks out on one side comes back in on the other. It has to draw the same each time. */
export function seamless(paint: CanvasRenderingContext2D, draw: () => void): void {
  const { width, height } = paint.canvas;
  for (const x of [-width, 0, width]) {
    for (const y of [-height, 0, height]) {
      paint.save();
      paint.translate(x, y);
      draw();
      paint.restore();
    }
  }
}

/** A round stain without an edge. `color` is what goes inside rgb(). */
export function stain(paint: CanvasRenderingContext2D, x: number, y: number, radius: number, color: string, strength: number): void {
  const fade = paint.createRadialGradient(x, y, 0, x, y, radius);
  fade.addColorStop(0, `rgb(${color} / ${strength})`);
  fade.addColorStop(0.5, `rgb(${color} / ${strength * 0.6})`);
  fade.addColorStop(1, `rgb(${color} / 0)`);
  paint.fillStyle = fade;
  paint.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}
