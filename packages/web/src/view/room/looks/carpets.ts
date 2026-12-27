import type { GoodId } from "@office/core";
import type { TeamMark } from "../../../shared/teamLook.ts";
import { repeatableRandom } from "../../shared/canvasTexture.ts";

type Paint = CanvasRenderingContext2D;
interface Size {
  width: number;
  depth: number;
}
/** Around the desks, in metres from the corner at the back on the left. */
type Weave = (paint: Paint, size: Size, color: string) => void;

const DARK = "#1d2126";
const CREAM = "#d9cdb0";
/** For a carpet on the side where nobody works yet. */
const NOBODYS = "#a8843f";
/** Where the letters of a name stand, and how big they are. */
const NAME = { foot: 1.18, size: 0.98 };
/** Behind the name, on a carpet that would drown it out. */
const PLATE = { from: 0.34, to: 1.42 };

/** The team's colour goes around it and its name along the back, whatever else there is. One unit of `paint` is a metre. */
export function paintCarpet(paint: Paint, size: Size, mark: TeamMark | null, good: GoodId | null): void {
  const color = mark?.color ?? NOBODYS;
  switch (good) {
    case "persian":
      persian(paint, size, color);
      break;
    case "zebra":
      zebra(paint, size, color);
      break;
    case "race-track":
      raceTrack(paint, size, color);
      break;
    case "rainbow":
      rainbow(paint, size, color);
      break;
    default:
      return plain(paint, size, mark);
  }
  if (mark) namePlate(paint, size, mark);
}

const fill = (paint: Paint, color: string, x: number, y: number, width: number, height: number): void => {
  paint.fillStyle = color;
  paint.fillRect(x, y, width, height);
};
const frame = (paint: Paint, { width, depth }: Size, color: string, inset: number, wide: number): void => {
  paint.strokeStyle = color;
  paint.lineWidth = wide;
  paint.strokeRect(inset, inset, width - 2 * inset, depth - 2 * inset);
};
const disc = (paint: Paint, color: string, x: number, y: number, radius: number): void => {
  paint.fillStyle = color;
  paint.beginPath();
  paint.arc(x, y, radius, 0, 2 * Math.PI);
  paint.fill();
};

/** How it came with the office. */
const plain = (paint: Paint, size: Size, mark: TeamMark | null): void => {
  if (!mark) return;
  fill(paint, DARK, 0, 0, size.width, size.depth);
  paint.globalAlpha = 0.17;
  fill(paint, mark.color, 0, 0, size.width, size.depth);
  paint.globalAlpha = 0.6;
  frame(paint, size, mark.color, 0.22, 0.07);
  paint.globalAlpha = 0.75;
  weaveName(paint, size, mark);
  paint.globalAlpha = 1;
};

function weaveName(paint: Paint, size: Size, { place, color }: TeamMark): void {
  paint.fillStyle = color;
  inLetters(paint, size, (width) => paint.fillText(place.toUpperCase(), 0, 0, width));
}

/** Letters are measured in centimetres: a font smaller than a pixel comes out crooked. */
function inLetters<Result>(paint: Paint, { width }: Size, write: (most: number) => Result): Result {
  paint.save();
  paint.translate(width / 2, NAME.foot);
  paint.scale(0.01, 0.01);
  paint.textAlign = "center";
  paint.textBaseline = "alphabetic";
  paint.font = `600 ${NAME.size * 100}px "Barlow Condensed"`;
  paint.letterSpacing = "12px";
  const result = write((width - 1) * 100);
  paint.restore();
  return result;
}

function namePlate(paint: Paint, size: Size, mark: TeamMark): void {
  const width = 0.6 + inLetters(paint, size, (most) => Math.min(most, paint.measureText(mark.place.toUpperCase()).width) / 100);
  const [left, high] = [(size.width - width) / 2, PLATE.to - PLATE.from];
  fill(paint, "#14161b", left, PLATE.from, width, high);
  paint.strokeStyle = mark.color;
  paint.lineWidth = 0.06;
  paint.strokeRect(left + 0.08, PLATE.from + 0.08, width - 0.16, high - 0.16);
  weaveName(paint, size, mark);
}

/** The same colour, darker or lighter. */
const shade = (color: string, part: number, towards = "#0d0b10"): string => `color-mix(in srgb, ${color} ${part}%, ${towards})`;

const persian: Weave = (paint, size, color) => {
  const { width, depth } = size;
  const [field, deep, light] = [shade(color, 48, "#1c1218"), shade(color, 20, "#170b10"), shade(color, 24, "#d6b878")];
  fill(paint, deep, 0, 0, width, depth);
  // Fringe at both ends.
  for (let x = 0.04; x < width; x += 0.09) for (const y of [0, depth - 0.16]) fill(paint, CREAM, x, y, 0.045, 0.16);
  fill(paint, deep, 0, 0.16, width, depth - 0.32);
  const inner = 1.05;
  fill(paint, field, inner, inner, width - 2 * inner, depth - 2 * inner);
  frame(paint, size, CREAM, 0.26, 0.05);
  frame(paint, size, color, 0.36, 0.08);
  frame(paint, size, CREAM, 0.94, 0.05);
  frame(paint, size, color, 1.04, 0.06);
  for (const { x, y } of along(size, 0.65, 0.62)) rosette(paint, x, y, 0.21, light, "#8e2f2a");
  // Small flowers all over the field, under everything else.
  for (let row = 0; row * 0.62 < depth - 2.6; row++) {
    for (let column = 0; column * 0.62 < width - 2.4; column++) {
      const [x, y] = [1.36 + column * 0.62 + (row % 2) * 0.31, 1.4 + row * 0.62];
      if (x < width - 1.2) rosette(paint, x, y, 0.09, shade(color, 62, "#e8cf9a"), deep);
    }
  }
  for (const [x, turn] of [[inner, 0], [width - inner, 1]] as const) for (const [y, over] of [[inner, 0], [depth - inner, 1]] as const) corner(paint, x, y, turn ? -1 : 1, over ? -1 : 1, deep, light);
  medallion(paint, width / 2, depth / 2, color, deep, light);
};

/** Points around the edge of a carpet, evenly spaced. */
function along({ width, depth }: Size, inset: number, apart: number): { x: number; y: number }[] {
  const [across, down] = [Math.round((width - 2 * inset) / apart), Math.round((depth - 2 * inset) / apart)];
  const x = (index: number) => inset + (index * (width - 2 * inset)) / across;
  const y = (index: number) => inset + (index * (depth - 2 * inset)) / down;
  return [
    ...Array.from({ length: across + 1 }, (_, index) => [{ x: x(index), y: inset }, { x: x(index), y: depth - inset }]).flat(),
    ...Array.from({ length: down - 1 }, (_, index) => [{ x: inset, y: y(index + 1) }, { x: width - inset, y: y(index + 1) }]).flat(),
  ];
}

function rosette(paint: Paint, x: number, y: number, radius: number, petals: string, heart: string): void {
  for (let petal = 0; petal < 8; petal++) disc(paint, petals, x + Math.cos((petal * Math.PI) / 4) * radius * 0.66, y + Math.sin((petal * Math.PI) / 4) * radius * 0.66, radius * 0.32);
  disc(paint, heart, x, y, radius * 0.45);
}

/** A quarter of the medallion in each corner. */
function corner(paint: Paint, x: number, y: number, right: number, down: number, dark: string, light: string): void {
  paint.save();
  paint.beginPath();
  paint.rect(Math.min(x, x + right * 2), Math.min(y, y + down * 2.4), 2, 2.4);
  paint.clip();
  for (const [size, color] of [[1.7, light], [1.6, dark], [1.15, light], [1.08, "#7d2824"], [0.5, light]] as const) star(paint, x, y, size, size * 1.15, color);
  paint.restore();
}

function medallion(paint: Paint, x: number, y: number, color: string, dark: string, light: string): void {
  for (const [size, paintedIn] of [[2.6, light], [2.48, dark], [2.05, color], [1.92, "#7d2824"], [1.3, light], [1.2, dark], [0.75, color]] as const) star(paint, x, y, size * 0.8, size, paintedIn);
  for (let index = 0; index < 12; index++) {
    const angle = (index / 12) * 2 * Math.PI;
    rosette(paint, x + Math.cos(angle) * 1.25, y + Math.sin(angle) * 1.6, 0.14, light, dark);
  }
  rosette(paint, x, y, 0.42, light, dark);
}

/** A round shape with sixteen soft points. */
function star(paint: Paint, x: number, y: number, across: number, high: number, color: string): void {
  paint.fillStyle = color;
  paint.beginPath();
  const steps = 128;
  for (let step = 0; step < steps; step++) {
    const angle = (step / steps) * 2 * Math.PI;
    const reach = 0.93 + 0.07 * Math.cos(angle * 16);
    paint.lineTo(x + Math.cos(angle) * across * reach, y + Math.sin(angle) * high * reach);
  }
  paint.fill();
}

const zebra: Weave = (paint, size, color) => {
  const { width, depth } = size;
  fill(paint, "#b9b2a2", 0, 0, width, depth);
  paint.fillStyle = "#15151a";
  const random = repeatableRandom(23);
  const stripes = 17;
  for (let stripe = -2; stripe < stripes + 2; stripe++) {
    const middle = ((stripe + 0.5) / stripes) * depth;
    const [thick, phase] = [0.2 + random() * 0.1, random() * 0.9];
    const wave = (x: number) => middle + 0.34 * Math.sin(x * 0.95 + stripe * 0.32) + 0.13 * Math.sin(x * 2.3 + phase * 7);
    // Each one runs from an edge to a point past the middle, like fingers of two hands.
    const [from, to] = stripe % 2 === 0 ? [0, width * (0.72 + random() * 0.24)] : [width, width * (0.28 - random() * 0.24)];
    paint.beginPath();
    const steps = 40;
    const at = (step: number) => from + ((to - from) * step) / steps;
    const half = (step: number) => thick * Math.sqrt(1 - step / steps) * (1 + 0.25 * Math.sin(step * 0.7 + phase * 9));
    for (let step = 0; step <= steps; step++) paint.lineTo(at(step), wave(at(step)) - half(step));
    for (let step = steps; step >= 0; step--) paint.lineTo(at(step), wave(at(step)) + half(step));
    paint.fill();
  }
  frame(paint, size, "#15151a", 0.17, 0.34);
  frame(paint, size, color, 0.17, 0.16);
};

const ROAD = "#3a3d44";
const LINE = "#d8d2c2";

/** A town seen from above, with its roads between the desks. */
const raceTrack: Weave = (paint, size, color) => {
  const { width, depth } = size;
  const random = repeatableRandom(52);
  fill(paint, "#3f6b35", 0, 0, width, depth);
  for (let patch = 0; patch < 26; patch++) disc(paint, patch % 2 === 0 ? "#467539" : "#386130", random() * width, random() * depth, 0.4 + random() * 0.7);
  const [left, right, middle] = [0.78, width - 0.78, width / 2];
  const [top, bottom] = [1.95, depth - 0.8];
  const lanes = [4.9, 8.7];
  const roads = (): void => {
    paint.beginPath();
    paint.roundRect(left, top, right - left, bottom - top, 0.8);
    paint.moveTo(middle, top);
    paint.lineTo(middle, bottom);
    for (const y of lanes) {
      paint.moveTo(left, y);
      paint.lineTo(right, y);
    }
    paint.stroke();
  };
  for (const [road, wide] of [[LINE, 0.94], [ROAD, 0.84]] as const) {
    paint.strokeStyle = road;
    paint.lineWidth = wide;
    roads();
  }
  paint.strokeStyle = LINE;
  paint.lineWidth = 0.05;
  paint.setLineDash([0.26, 0.24]);
  roads();
  paint.setLineDash([]);
  // Nobody has priority where the roads cross.
  for (const y of lanes) fill(paint, ROAD, middle - 0.42, y - 0.42, 0.84, 0.84);
  for (const y of lanes) for (const side of [-1, 1]) crossing(paint, middle + side * 0.72, y);
  finishLine(paint, middle, (lanes[0]! + top) / 2 + 0.35);
  const cars = ["#c8382e", "#e0b23c", "#3f7fd0", "#e8e2d2", color];
  const parked: [x: number, y: number, isUpright: boolean][] = [[left + 0.2, 6.1, true], [right - 0.2, 9.6, true], [middle - 0.2, 7.3, true], [middle + 0.2, 10.3, true], [3.1, lanes[1]! + 0.2, false], [7.0, lanes[0]! - 0.2, false], [3.4, bottom - 0.2, false], [2.7, top + 0.2, false], [7.4, bottom + 0.2, false]];
  parked.forEach(([x, y, isUpright], index) => car(paint, x, y, isUpright, cars[index % cars.length]!));
  frame(paint, size, "#1b1d22", 0.1, 0.2);
  frame(paint, size, color, 0.14, 0.16);
};

function crossing(paint: Paint, x: number, y: number): void {
  for (let bar = 0; bar < 5; bar++) fill(paint, LINE, x - 0.14, y - 0.38 + bar * 0.17, 0.28, 0.09);
}

function finishLine(paint: Paint, x: number, y: number): void {
  const square = 0.12;
  for (let row = 0; row < 4; row++) for (let column = 0; column < 7; column++) fill(paint, (row + column) % 2 === 0 ? "#efe9db" : "#15151a", x - 0.42 + column * square, y + row * square, square, square);
}

function car(paint: Paint, x: number, y: number, isUpright: boolean, color: string): void {
  paint.save();
  paint.translate(x, y);
  if (isUpright) paint.rotate(Math.PI / 2);
  paint.fillStyle = "#15161a";
  for (const wheel of [-0.15, 0.13]) paint.fillRect(wheel - 0.05, -0.16, 0.1, 0.32);
  paint.fillStyle = color;
  paint.beginPath();
  paint.roundRect(-0.27, -0.14, 0.54, 0.28, 0.08);
  paint.fill();
  fill(paint, "#1f2a38", -0.12, -0.11, 0.2, 0.22);
  fill(paint, color, -0.07, -0.1, 0.1, 0.2);
  paint.restore();
}

/** Red outside, violet inside, a little faded so the desks stay easy to see. */
const BOW = ["#a03a34", "#b56a2e", "#b8993e", "#4f8642", "#377693", "#424f94", "#6d4184"];

const rainbow: Weave = (paint, size, color) => {
  const { width, depth } = size;
  fill(paint, shade(color, 16, "#121a2e"), 0, 0, width, depth);
  const random = repeatableRandom(8);
  for (let star = 0; star < 90; star++) disc(paint, "#cdd6ea", random() * width, random() * depth * 0.55, 0.015 + random() * 0.025);
  const [x, y, outer, band] = [width / 2, depth - 0.7, depth - 2.5, 0.98];
  paint.save();
  paint.beginPath();
  paint.rect(0.3, 0.3, width - 0.6, depth - 0.6);
  paint.clip();
  BOW.forEach((bow, index) => disc(paint, bow, x, y, outer - index * band));
  disc(paint, shade(color, 30, "#1a2340"), x, y, outer - BOW.length * band);
  for (const [cloudX, size] of [[0.9, 1], [width - 0.9, 1], [2.9, 0.75], [width - 2.9, 0.75], [width / 2, 0.8]] as const) cloud(paint, cloudX, depth - 0.75, size);
  paint.restore();
  frame(paint, size, "#14161b", 0.15, 0.3);
  frame(paint, size, color, 0.2, 0.12);
};

function cloud(paint: Paint, x: number, y: number, size: number): void {
  for (const [dx, dy, radius] of [[-0.75, 0.1, 0.42], [-0.25, -0.18, 0.58], [0.35, -0.1, 0.5], [0.85, 0.12, 0.38], [0, 0.25, 0.5]] as const) disc(paint, "#aeb4c4", x + dx * size, y + dy * size, radius * size);
}
