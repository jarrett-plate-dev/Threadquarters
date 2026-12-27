import type { Texture } from "three";
import { paintable, repeatableRandom } from "../shared/canvasTexture.ts";

/** What there is to see outside. `aspect` is width over height. */
export function cityAtNight(aspect: number, seed: number): Texture {
  const height = 384;
  const width = Math.round(height * aspect);
  const { texture, paint } = paintable(width, height);
  const random = repeatableRandom(seed);
  const sky = paint.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, "#070b16");
  sky.addColorStop(1, "#1b2740");
  paint.fillStyle = sky;
  paint.fillRect(0, 0, width, height);
  for (let x = -20; x < width; ) {
    const wide = 40 + random() * 70;
    const top = height * (0.3 + random() * 0.45);
    paint.fillStyle = `hsl(222 30% ${6 + random() * 5}%)`;
    paint.fillRect(x, top, wide, height - top);
    for (let row = top + 10; row < height - 8; row += 15) {
      for (let column = x + 7; column < x + wide - 9; column += 12) {
        if (random() > 0.32) continue;
        paint.fillStyle = `hsl(${36 + random() * 16} 75% ${48 + random() * 22}% / ${0.35 + random() * 0.5})`;
        paint.fillRect(column, row, 5, 8);
      }
    }
    x += wide + random() * 14;
  }
  return texture;
}
