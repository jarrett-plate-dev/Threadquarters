import { MeshStandardMaterial, type Texture } from "three";
import type { GoodId } from "@office/core";
import { paintable, repeatableRandom } from "../../shared/canvasTexture.ts";
import { lava } from "./lava.ts";
import { onceEach } from "./onceEach.ts";
import { laidOut, seamless, stain } from "./patterns.ts";

const PIXELS = 1024;

/** What the floor of the office is made of. One unit of its drawing is one metre. */
export const floorPaint = onceEach((good: GoodId | null): MeshStandardMaterial => {
  switch (good) {
    case "dark-oak":
      return new MeshStandardMaterial({ map: darkOak(), roughness: 0.5 });
    case "checkered":
      return new MeshStandardMaterial({ map: checkered(), roughness: 0.5 });
    case "marble":
      return new MeshStandardMaterial({ map: marble(), roughness: 0.48 });
    case "lava":
      return lava();
    default:
      return new MeshStandardMaterial({ map: floorboards(), roughness: 0.55 });
  }
});

/** As it was built. */
function floorboards(): Texture {
  const painting = paintable(PIXELS, PIXELS);
  const { paint } = painting;
  const random = repeatableRandom(7);
  const rows = 16;
  const height = PIXELS / rows;
  for (let row = 0; row < rows; row++) {
    for (let x = -random() * 400; x < PIXELS; ) {
      const length = 260 + random() * 260;
      const light = 20 + random() * 9;
      paint.fillStyle = `hsl(${22 + random() * 8} ${26 + random() * 8}% ${light}%)`;
      paint.fillRect(x, row * height, length, height);
      paint.strokeStyle = `hsl(20 25% ${light + 4}% / 0.35)`;
      for (let grain = 0; grain < 5; grain++) {
        const y = row * height + random() * height;
        paint.beginPath();
        paint.moveTo(x, y);
        paint.bezierCurveTo(x + length / 3, y + random() * 6 - 3, x + length / 1.5, y + random() * 6 - 3, x + length, y);
        paint.stroke();
      }
      paint.strokeStyle = "rgb(12 9 8 / 0.8)";
      paint.strokeRect(x, row * height, length, height);
      x += length;
    }
  }
  return laidOut(painting, 3.2);
}

/** Wide, long and nearly black. */
function darkOak(): Texture {
  const painting = paintable(PIXELS, PIXELS);
  const { paint } = painting;
  const random = repeatableRandom(21);
  const rows = 12;
  const height = PIXELS / rows;
  for (let row = 0; row < rows; row++) {
    const start = random() * PIXELS;
    const joint = 0.35 + random() * 0.3;
    for (const [from, part] of [[start, joint], [start + joint * PIXELS, 1 - joint]] as const) {
      const [length, hue, light] = [part * PIXELS, 17 + random() * 8, 12 + random() * 7];
      const grains = Array.from({ length: 11 }, () => ({ y: random() * height, bend: random() * 10 - 5, strength: 0.15 + random() * 0.4 }));
      for (const x of [from - PIXELS, from]) {
        paint.fillStyle = `hsl(${hue} 42% ${light}%)`;
        paint.fillRect(x, row * height, length, height);
        for (const { y, bend, strength } of grains) {
          paint.strokeStyle = `hsl(${hue + 6} 38% ${light + 6}% / ${strength})`;
          paint.beginPath();
          paint.moveTo(x, row * height + y);
          paint.bezierCurveTo(x + length * 0.3, row * height + y + bend, x + length * 0.7, row * height + y - bend, x + length, row * height + y);
          paint.stroke();
        }
        paint.fillStyle = "rgb(5 3 3 / 0.9)";
        paint.fillRect(x, row * height, length, 3);
        paint.fillRect(x, row * height, 3, height);
        paint.fillStyle = `hsl(${hue + 8} 40% ${light + 13}% / 0.5)`;
        paint.fillRect(x + 3, row * height + 3, length - 3, 1.5);
      }
    }
  }
  return laidOut(painting, 3.4);
}

function checkered(): Texture {
  const painting = paintable(PIXELS, PIXELS);
  const { paint } = painting;
  const random = repeatableRandom(5);
  const count = 4;
  const size = PIXELS / count;
  for (let row = 0; row < count; row++) {
    for (let column = 0; column < count; column++) {
      const isLight = (row + column) % 2 === 0;
      const [x, y] = [column * size, row * size];
      paint.fillStyle = isLight ? `hsl(38 ${16 + random() * 5}% ${49 + random() * 5}%)` : `hsl(230 9% ${8 + random() * 3}%)`;
      paint.fillRect(x, y, size, size);
      paint.save();
      paint.beginPath();
      paint.rect(x, y, size, size);
      paint.clip();
      paint.strokeStyle = isLight ? "hsl(34 14% 34%)" : "hsl(230 8% 28%)";
      for (let vein = 0; vein < 4; vein++) wander(paint, random, x + random() * size, y + random() * size, size * 1.2, 0.2);
      paint.restore();
      paint.strokeStyle = "rgb(10 10 12 / 0.75)";
      paint.lineWidth = 3;
      paint.strokeRect(x, y, size, size);
      paint.strokeStyle = `rgb(255 250 240 / ${isLight ? 0.3 : 0.1})`;
      paint.lineWidth = 2;
      paint.strokeRect(x + 4, y + 4, size - 8, size - 8);
    }
  }
  return laidOut(painting, 3.2);
}

/** Large slabs, each with veins of its own, and a dark diamond where four of them meet. */
function marble(): Texture {
  const painting = paintable(PIXELS, PIXELS);
  const { paint } = painting;
  const random = repeatableRandom(12);
  const count = 4;
  const size = PIXELS / count;
  for (let row = 0; row < count; row++) {
    for (let column = 0; column < count; column++) {
      const [x, y] = [column * size, row * size];
      paint.save();
      paint.beginPath();
      paint.rect(x, y, size, size);
      paint.clip();
      paint.fillStyle = `hsl(${32 + random() * 8} 15% ${43 + random() * 6}%)`;
      paint.fillRect(x, y, size, size);
      for (let cloud = 0; cloud < 6; cloud++) stain(paint, x + random() * size, y + random() * size, 50 + random() * 90, random() < 0.7 ? "186 172 148" : "92 86 82", 0.35);
      const slant = random() * 2 * Math.PI;
      // They all start outside, on the same side.
      const vein = (length: number, strength: number) => {
        const aside = (random() - 0.5) * size * 1.5;
        const [fromX, fromY] = [x + size / 2 - Math.cos(slant) * size * 0.7, y + size / 2 - Math.sin(slant) * size * 0.7];
        wander(paint, random, fromX - Math.sin(slant) * aside, fromY + Math.cos(slant) * aside, size * length, strength, slant);
      };
      paint.strokeStyle = "hsl(30 8% 17%)";
      for (const length of [1.8, 1.7, 1.2, 0.9]) vein(length, 0.6);
      paint.strokeStyle = "hsl(40 45% 78%)";
      for (const length of [1.6, 1.1]) vein(length, 0.5);
      paint.restore();
      paint.strokeStyle = "rgb(45 42 40 / 0.55)";
      paint.lineWidth = 2;
      paint.strokeRect(x, y, size, size);
    }
  }
  paint.fillStyle = "#262327";
  seamless(paint, () => {
    for (let corner = 0; corner < count * count; corner++) {
      const [x, y] = [(corner % count) * size, Math.floor(corner / count) * size];
      paint.beginPath();
      paint.moveTo(x - 26, y);
      paint.lineTo(x, y - 26);
      paint.lineTo(x + 26, y);
      paint.lineTo(x, y + 26);
      paint.fill();
    }
  });
  return laidOut(painting, 5.6);
}

/** A crooked vein through a stone, thinner towards its end. */
function wander(paint: CanvasRenderingContext2D, random: () => number, x: number, y: number, length: number, strength: number, slant = random() * 2 * Math.PI): void {
  const steps = 22;
  let angle = slant;
  for (let step = 0; step < steps; step++) {
    angle += (random() - 0.5) * 0.9;
    // Back to where it was going, so it doesn't curl up.
    angle += (slant - angle) * 0.3;
    const [toX, toY] = [x + (Math.cos(angle) * length) / steps, y + (Math.sin(angle) * length) / steps];
    paint.globalAlpha = strength * (1 - step / steps);
    paint.lineWidth = 0.8 + 3.2 * (1 - step / steps) * (0.5 + random() / 2);
    paint.beginPath();
    paint.moveTo(x, y);
    paint.lineTo(toX, toY);
    paint.stroke();
    [x, y] = [toX, toY];
  }
  paint.globalAlpha = 1;
}
