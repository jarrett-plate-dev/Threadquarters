import { MeshStandardMaterial, type Texture } from "three";
import type { GoodId } from "@office/core";
import { ROOM, WALL_HEIGHT } from "../../../simulation/floorPlan.ts";
import { paintable, repeatableRandom, type Painting } from "../../shared/canvasTexture.ts";
import { onceEach } from "./onceEach.ts";
import { laidOut, seamless, stain } from "./patterns.ts";

/** What the walls are painted with. One unit of the drawing is one metre. */
interface Wallpaper {
  back: MeshStandardMaterial;
  sides: MeshStandardMaterial;
}

const PIXELS_PER_METRE = 200;
const WAINSCOT = 0.9;
const RAIL_HEIGHT = 0.06;
const BACK_WALL = ROOM.maxX - ROOM.minX;

export const wallpaperFor = onceEach((good: GoodId | null): Wallpaper => {
  switch (good) {
    case "navy":
      return everywhere(navy());
    case "brick":
      return everywhere(brick());
    case "jungle":
      return everywhere(jungle());
    case "space":
      return { back: glowing(space(BACK_WALL, 3, true)), sides: glowing(space(12, 8, false)) };
    default:
      return everywhere(asBuilt());
  }
});

function everywhere(map: Texture): Wallpaper {
  const paint = new MeshStandardMaterial({ map, roughness: 0.75 });
  return { back: paint, sides: paint };
}

/** Stars don't wait for a lamp. */
const glowing = (map: Texture): MeshStandardMaterial => new MeshStandardMaterial({ map, emissiveMap: map, emissive: "#ffffff", emissiveIntensity: 0.55, roughness: 0.9 });

/** A strip of wall this many metres wide, measured from the floor up. */
function strip(metres: number): Painting & { band: (from: number, to: number, color: string) => void } {
  const painting = paintable(Math.round(metres * PIXELS_PER_METRE), WALL_HEIGHT * PIXELS_PER_METRE);
  const { paint } = painting;
  const band = (from: number, to: number, color: string) => {
    paint.fillStyle = color;
    paint.fillRect(0, (WALL_HEIGHT - to) * PIXELS_PER_METRE, paint.canvas.width, (to - from) * PIXELS_PER_METRE);
  };
  return { ...painting, band };
}

/** Dark below, a rail, and lighter above. */
function asBuilt(): Texture {
  const { band, ...painting } = strip(0.25);
  band(0, WAINSCOT, "#3d4046");
  band(WAINSCOT, WAINSCOT + RAIL_HEIGHT, "#24262b");
  band(WAINSCOT + RAIL_HEIGHT, WALL_HEIGHT, "#6d6a66");
  return laidOut(painting, 0.25, WALL_HEIGHT);
}

/** Panels below a white rail. */
function navy(): Texture {
  const width = 1.2;
  const { band, ...painting } = strip(width);
  const { paint } = painting;
  const metre = PIXELS_PER_METRE;
  const white = "#e9e4d6";
  band(0, WAINSCOT, "#2b3f63");
  band(WAINSCOT, WALL_HEIGHT, "#4d6896");
  band(WAINSCOT, WAINSCOT + 0.09, white);
  band(WAINSCOT - 0.02, WAINSCOT, "#101a2e");
  band(0, 0.13, white);
  band(0.13, 0.15, "#101a2e");
  band(WALL_HEIGHT - 0.1, WALL_HEIGHT, white);
  const [x, y, across, high] = [0.13 * metre, (WALL_HEIGHT - 0.76) * metre, (width - 0.26) * metre, 0.5 * metre];
  paint.lineWidth = 4;
  paint.strokeStyle = "#1a2842";
  paint.strokeRect(x, y, across, high);
  paint.strokeStyle = "#48618f";
  paint.strokeRect(x + 4, y + 4, across - 8, high - 8);
  return laidOut(painting, width, WALL_HEIGHT);
}

function brick(): Texture {
  const width = 3;
  const { band, ...painting } = strip(width);
  const { paint } = painting;
  const random = repeatableRandom(17);
  const [long, high, joint] = [0.25 * PIXELS_PER_METRE, paint.canvas.height / 34, 0.014 * PIXELS_PER_METRE];
  band(0, WALL_HEIGHT, "#5d5148");
  for (let row = 0; row * high < paint.canvas.height; row++) {
    for (let brick = 0; brick < paint.canvas.width / long; brick++) {
      const isBurnt = random() < 0.14;
      const [hue, saturation, light] = isBurnt ? [10, 34, 29 + random() * 4] : [12 + random() * 7, 42 + random() * 12, 38 + random() * 9];
      paint.fillStyle = `hsl(${hue} ${saturation}% ${light}%)`;
      const x = brick * long + (row % 2) * (long / 2);
      for (const at of [x, x - paint.canvas.width]) paint.fillRect(at + joint / 2, row * high + joint / 2, long - joint, high - joint);
    }
  }
  seamless(paint, () => {
    const again = repeatableRandom(3);
    for (let patch = 0; patch < 12; patch++) stain(paint, again() * paint.canvas.width, again() * paint.canvas.height, 60 + again() * 90, patch % 2 === 0 ? "20 12 10" : "190 130 100", 0.16);
  });
  band(0, 0.14, "#231d1b");
  return laidOut(painting, width, WALL_HEIGHT);
}

/** Leaves as large as a laptop, the dark ones behind. */
function jungle(): Texture {
  const width = 5;
  const { band, ...painting } = strip(width);
  const { paint } = painting;
  const { width: across, height: high } = paint.canvas;
  const random = repeatableRandom(44);
  band(0, WALL_HEIGHT, "#143029");
  const layers = [
    { count: 34, light: 18, size: 0.62 },
    { count: 26, light: 27, size: 0.6 },
    { count: 17, light: 38, size: 0.52 },
  ];
  for (const { count, light, size } of layers) {
    for (let index = 0; index < count; index++) {
      const leaf = {
        x: ((index + random()) / count) * across,
        y: random() * high,
        turn: random() * 2 * Math.PI,
        length: size * (0.75 + random() * 0.5) * PIXELS_PER_METRE,
        color: { hue: 118 + random() * 48, light: light + random() * 7 },
      };
      const draw = [monstera, banana, palm][Math.floor(random() * 3)]!;
      for (const x of [leaf.x - across, leaf.x, leaf.x + across]) {
        paint.save();
        paint.translate(x, leaf.y);
        paint.rotate(leaf.turn);
        draw(paint, leaf.length, leaf.color);
        paint.restore();
      }
    }
  }
  for (let index = 0; index < 5; index++) flower(paint, ((index + 0.2 + random() * 0.6) / 5) * across, (0.15 + random() * 0.6) * high);
  band(0, 0.12, "#16110d");
  return laidOut(painting, width, WALL_HEIGHT);
}

interface LeafColor {
  hue: number;
  light: number;
}
const green = ({ hue, light }: LeafColor, more = 0): string => `hsl(${hue} 44% ${light + more}%)`;

/** Around the origin, pointing up. */
function blade(paint: CanvasRenderingContext2D, length: number, wide: number): void {
  paint.beginPath();
  paint.moveTo(0, length / 2);
  paint.bezierCurveTo(-wide, length / 5, -wide * 0.8, -length / 4, 0, -length / 2);
  paint.bezierCurveTo(wide * 0.8, -length / 4, wide, length / 5, 0, length / 2);
}

function banana(paint: CanvasRenderingContext2D, length: number, color: LeafColor): void {
  blade(paint, length * 1.25, length * 0.34);
  paint.fillStyle = green(color);
  paint.fill();
  paint.strokeStyle = green(color, 8);
  paint.lineWidth = 1.5;
  for (let vein = -4; vein < 5; vein++) {
    const y = vein * length * 0.11;
    const reach = length * 0.2 * Math.sqrt(1 - (vein / 5.6) ** 2);
    paint.beginPath();
    paint.moveTo(-reach, y - length * 0.08);
    paint.lineTo(0, y);
    paint.lineTo(reach, y - length * 0.08);
    paint.stroke();
  }
  midrib(paint, length * 0.6, color);
}

/** With the holes it is known for. */
function monstera(paint: CanvasRenderingContext2D, length: number, color: LeafColor): void {
  blade(paint, length, length * 0.72);
  paint.fillStyle = green(color, 2);
  paint.fill();
  paint.fillStyle = "#0b1b18";
  for (const side of [-1, 1]) {
    for (let cut = 0; cut < 4; cut++) {
      const y = length * (0.24 - cut * 0.16);
      paint.beginPath();
      paint.moveTo(side * length * 0.14, y);
      paint.lineTo(side * length * 0.62, y - length * 0.16);
      paint.lineTo(side * length * 0.62, y - length * 0.075);
      paint.fill();
    }
  }
  midrib(paint, length * 0.47, color);
}

function palm(paint: CanvasRenderingContext2D, length: number, color: LeafColor): void {
  paint.fillStyle = green(color, 1);
  for (let finger = 0; finger < 9; finger++) {
    for (const side of [-1, 1]) {
      paint.save();
      paint.translate(0, length * (0.5 - finger * 0.115));
      paint.rotate(side * (1.15 - finger * 0.085));
      paint.translate(0, -length * 0.24);
      blade(paint, length * 0.5, length * 0.06);
      paint.fill();
      paint.restore();
    }
  }
  midrib(paint, length * 0.55, color);
}

function midrib(paint: CanvasRenderingContext2D, half: number, color: LeafColor): void {
  paint.strokeStyle = green(color, 14);
  paint.lineWidth = 3;
  paint.beginPath();
  paint.moveTo(0, half);
  paint.lineTo(0, -half * 0.9);
  paint.stroke();
}

function flower(paint: CanvasRenderingContext2D, x: number, y: number): void {
  paint.save();
  paint.translate(x, y);
  for (let petal = 0; petal < 6; petal++) {
    paint.rotate(Math.PI / 3);
    paint.save();
    paint.translate(0, -22);
    blade(paint, 50, 19);
    paint.fillStyle = petal % 2 === 0 ? "#c4574a" : "#d6705a";
    paint.fill();
    paint.restore();
  }
  paint.fillStyle = "#e2b04c";
  paint.beginPath();
  paint.arc(0, 0, 9, 0, 2 * Math.PI);
  paint.fill();
  paint.restore();
}

/** Stars, some mist between them, and the one planet. */
function space(width: number, seed: number, hasPlanet: boolean): Texture {
  // Wide enough for the whole back wall, so it only just fits on a phone.
  const pixels = Math.min(PIXELS_PER_METRE, 4096 / width);
  const painting = paintable(Math.round(width * pixels), Math.round(WALL_HEIGHT * pixels));
  const { paint } = painting;
  const { width: across, height: high } = paint.canvas;
  paint.fillStyle = "#070915";
  paint.fillRect(0, 0, across, high);
  seamless(paint, () => {
    const random = repeatableRandom(seed);
    for (let mist = 0; mist < width * 1.6; mist++) {
      stain(paint, random() * across, random() * high, (0.5 + random() * 1.3) * pixels, ["64 44 130", "28 74 130", "120 40 104"][mist % 3]!, 0.13 + random() * 0.17);
    }
    for (let star = 0; star < width * 34; star++) {
      const isBig = random() < 0.05;
      paint.globalAlpha = isBig ? 1 : 0.35 + random() * 0.6;
      paint.fillStyle = ["#ffffff", "#ffe6b8", "#bcd4ff"][star % 3]!;
      const [x, y, size] = [random() * across, random() * high, isBig ? 2.6 : 0.8 + random()];
      paint.beginPath();
      paint.arc(x, y, size, 0, 2 * Math.PI);
      paint.fill();
      if (!isBig) continue;
      paint.fillRect(x - 9, y - 0.6, 18, 1.2);
      paint.fillRect(x - 0.6, y - 9, 1.2, 18);
    }
    paint.globalAlpha = 1;
  });
  if (hasPlanet) planet(paint, (PLANET.x + width) * pixels, (WALL_HEIGHT - PLANET.y) * pixels, PLANET.radius * pixels);
  return laidOut(painting, width, WALL_HEIGHT);
}

/** Between two windows, where nothing hangs in front of it. */
const PLANET = { x: -7.62, y: 1.95, radius: 0.68 };

function planet(paint: CanvasRenderingContext2D, x: number, y: number, radius: number): void {
  paint.save();
  paint.translate(x, y);
  paint.rotate(-0.32);
  const ring = (from: number, to: number) => {
    for (const [size, color] of [[1.95, "#8f7a5a"], [1.78, "#d8bd8a"], [1.56, "#a88a62"]] as const) {
      paint.strokeStyle = color;
      paint.lineWidth = radius * 0.13;
      paint.beginPath();
      paint.ellipse(0, 0, radius * size, radius * size * 0.26, 0, from, to);
      paint.stroke();
    }
  };
  ring(Math.PI, 2 * Math.PI);
  paint.save();
  paint.beginPath();
  paint.arc(0, 0, radius, 0, 2 * Math.PI);
  paint.clip();
  const belts = ["#c9793f", "#e0a765", "#b8622f", "#dc9850", "#a9542c", "#d38a4a", "#9b4a2a"];
  belts.forEach((color, index) => {
    paint.fillStyle = color;
    paint.fillRect(-radius, radius * (-1 + (index * 2) / belts.length), radius * 2, (radius * 2) / belts.length + 1);
  });
  const night = paint.createRadialGradient(-radius * 0.45, -radius * 0.45, radius * 0.4, -radius * 0.2, -radius * 0.2, radius * 1.35);
  night.addColorStop(0, "rgb(5 6 18 / 0)");
  night.addColorStop(1, "rgb(5 6 18 / 0.92)");
  paint.fillStyle = night;
  paint.fillRect(-radius, -radius, radius * 2, radius * 2);
  paint.restore();
  ring(0, Math.PI);
  paint.restore();
}
