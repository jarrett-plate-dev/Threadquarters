import { Group, Mesh, MeshStandardMaterial, PlaneGeometry } from "three";
import { WORK_KINDS, type WorkKind } from "@office/core";
import type { Rect } from "../../../simulation/geometry.ts";
import { paintable, repeatableRandom } from "../../shared/canvasTexture.ts";
import { stain } from "./patterns.ts";

type Paint = CanvasRenderingContext2D;

interface AreaPlan {
  name: string;
  place: Rect;
  letters: string;
  /** Where the middle of the name is, in metres from the left: clear of what stands at the front. */
  nameAt: number;
  roughness: number;
  /** In metres, from the corner at the back on the left. */
  ground: (paint: Paint, width: number, depth: number) => void;
}

const PIXELS_PER_METRE = 64;
/** Just above the floorboards, like the carpets. */
const HEIGHT = 0.008;
/** How big the letters are, and how far their foot is from the front edge. */
const NAME = { size: 0.74, foot: 0.42 };

/** Where people go to do something that isn't done at a desk. */
export class WorkAreas {
  readonly object = new Group();
  readonly #areas: Record<WorkKind, Area> = { research: new Area(LIBRARY), build: new Area(WORKSHOP), test: new Area(LAB) };

  constructor() {
    this.object.add(...WORK_KINDS.map((kind) => this.#areas[kind].object));
  }

  /** How many work in each of them. */
  show(counts: Record<WorkKind, number>): void {
    for (const kind of WORK_KINDS) this.#areas[kind].show(counts[kind]);
  }
}

class Area {
  readonly object: Mesh;
  readonly #plan: AreaPlan;
  readonly #painting;
  /** The same without letters. */
  readonly #ground: HTMLCanvasElement;
  #count = -1;

  constructor(plan: AreaPlan) {
    this.#plan = plan;
    const { minX, maxX, minZ, maxZ } = plan.place;
    const [width, depth] = [maxX - minX, maxZ - minZ];
    const [across, down] = [Math.round(width * PIXELS_PER_METRE), Math.round(depth * PIXELS_PER_METRE)];
    this.#painting = paintable(across, down);
    const { paint } = paintable(across, down);
    paint.scale(PIXELS_PER_METRE, PIXELS_PER_METRE);
    plan.ground(paint, width, depth);
    this.#ground = paint.canvas;
    this.object = new Mesh(new PlaneGeometry(width, depth).rotateX(-Math.PI / 2), new MeshStandardMaterial({ map: this.#painting.texture, roughness: plan.roughness }));
    this.object.position.set((minX + maxX) / 2, HEIGHT, (minZ + maxZ) / 2);
    this.object.receiveShadow = true;
    this.show(0);
  }

  show(count: number): void {
    if (count === this.#count) return;
    this.#count = count;
    const { paint, texture } = this.#painting;
    const metre = PIXELS_PER_METRE;
    paint.globalAlpha = 1;
    paint.drawImage(this.#ground, 0, 0);
    paint.globalAlpha = 0.85;
    paint.fillStyle = this.#plan.letters;
    paint.textAlign = "center";
    paint.textBaseline = "alphabetic";
    paint.font = `600 ${NAME.size * metre}px "Barlow Condensed"`;
    paint.letterSpacing = `${0.06 * metre}px`;
    paint.fillText(count > 0 ? `${this.#plan.name}  ${count}` : this.#plan.name, this.#plan.nameAt * metre, paint.canvas.height - NAME.foot * metre);
    texture.needsUpdate = true;
  }
}

function fill(paint: Paint, color: string, x: number, y: number, width: number, depth: number): void {
  paint.fillStyle = color;
  paint.fillRect(x, y, width, depth);
}

const LIBRARY: AreaPlan = {
  name: "LIBRARY",
  place: { minX: -16.6, maxX: -7, minZ: 10.4, maxZ: 17.6 },
  letters: "#c9b26a",
  nameAt: 5,
  roughness: 1,
  ground: (paint, width, depth) => {
    fill(paint, "#143326", 0, 0, width, depth);
    // A lattice with a small diamond wherever two lines cross.
    const apart = 0.6;
    paint.strokeStyle = "#1d4433";
    paint.lineWidth = 0.05;
    paint.beginPath();
    for (let from = -depth; from < width; from += apart) {
      paint.moveTo(from, 0);
      paint.lineTo(from + depth, depth);
      paint.moveTo(from + depth, 0);
      paint.lineTo(from, depth);
    }
    paint.stroke();
    for (let row = 0; row * (apart / 2) < depth; row++) {
      for (let x = (row % 2) * (apart / 2); x < width; x += apart) {
        paint.save();
        paint.translate(x, row * (apart / 2));
        paint.rotate(Math.PI / 4);
        fill(paint, "#2a5a43", -0.045, -0.045, 0.09, 0.09);
        paint.restore();
      }
    }
    for (const [inset, wide, color] of [[0.16, 0.32, "#0e261c"], [0.2, 0.05, "#a08a4a"], [0.32, 0.025, "#a08a4a"]] as const) {
      paint.strokeStyle = color;
      paint.lineWidth = wide;
      paint.strokeRect(inset, inset, width - 2 * inset, depth - 2 * inset);
    }
  },
};

const WORKSHOP: AreaPlan = {
  name: "WORKSHOP",
  place: { minX: -5.9, maxX: 5.9, minZ: 10.8, maxZ: 17 },
  letters: "#d9b23c",
  nameAt: 2.8,
  roughness: 0.8,
  ground: (paint, width, depth) => {
    const random = repeatableRandom(19);
    fill(paint, "#5a5956", 0, 0, width, depth);
    for (let patch = 0; patch < 70; patch++) stain(paint, random() * width, random() * depth, 0.3 + random() * 1.2, patch % 2 === 0 ? "122 120 114" : "52 52 54", 0.22);
    for (let grain = 0; grain < 5000; grain++) fill(paint, random() < 0.5 ? "rgb(150 148 140 / 0.25)" : "rgb(30 30 32 / 0.25)", random() * width, random() * depth, 0.025, 0.025);
    // It was poured in slabs.
    for (const part of [1 / 3, 2 / 3]) fill(paint, "#3b3a39", width * part - 0.015, 0, 0.03, depth);
    fill(paint, "#3b3a39", 0, depth / 2 - 0.015, width, 0.03);
    for (const [x, y, size] of [[1.9, 3.1, 0.5], [7.6, 4.3, 0.36], [9.9, 2.8, 0.55], [4.1, 0.9, 0.3], [6.9, 1.3, 0.26]] as const) oil(paint, x, y, size, random);
    hazardStripes(paint, width, depth);
  },
};

/** A puddle that nobody wiped up, with drops around it. */
function oil(paint: Paint, x: number, y: number, size: number, random: () => number): void {
  stain(paint, x, y, size * 1.3, "24 20 18", 0.3);
  paint.fillStyle = "rgb(20 17 17 / 0.2)";
  for (let splash = 0; splash < 22; splash++) {
    const [angle, away] = [random() * 2 * Math.PI, random() * size * (splash < 12 ? 0.5 : 1.5)];
    paint.beginPath();
    paint.ellipse(x + Math.cos(angle) * away, y + Math.sin(angle) * away * 0.8, size * (splash < 12 ? 0.3 + random() * 0.35 : 0.03 + random() * 0.08), size * (splash < 12 ? 0.25 + random() * 0.25 : 0.03 + random() * 0.06), angle, 0, 2 * Math.PI);
    paint.fill();
  }
}

/** Yellow and black, all along the edge. */
function hazardStripes(paint: Paint, width: number, depth: number): void {
  const [wide, stripe] = [0.26, 0.3];
  paint.save();
  paint.beginPath();
  paint.rect(0, 0, width, depth);
  paint.rect(wide, wide, width - 2 * wide, depth - 2 * wide);
  paint.clip("evenodd");
  fill(paint, "#17171a", 0, 0, width, depth);
  paint.fillStyle = "#cfa02c";
  for (let x = -depth; x < width; x += stripe * 2) {
    paint.beginPath();
    paint.moveTo(x, depth);
    paint.lineTo(x + depth, 0);
    paint.lineTo(x + depth + stripe, 0);
    paint.lineTo(x + stripe, depth);
    paint.fill();
  }
  paint.restore();
}

const LAB: AreaPlan = {
  name: "LAB",
  place: { minX: 7, maxX: 16.7, minZ: 10.8, maxZ: 17.6 },
  letters: "#0c3350",
  nameAt: 4.5,
  roughness: 0.6,
  ground: (paint, width, depth) => {
    const random = repeatableRandom(33);
    const [across, down] = [Math.round(width / 0.3), Math.round(depth / 0.3)];
    const [wide, deep] = [width / across, depth / down];
    fill(paint, "#4c606c", 0, 0, width, depth);
    for (let row = 0; row < down; row++) {
      for (let column = 0; column < across; column++) {
        const isEdge = row === 0 || column === 0 || row === down - 1 || column === across - 1;
        const color = isEdge ? `hsl(203 46% ${30 + random() * 5}%)` : random() < 0.07 ? "hsl(202 36% 48%)" : `hsl(202 ${15 + random() * 8}% ${58 + random() * 6}%)`;
        fill(paint, color, column * wide + 0.012, row * deep + 0.012, wide - 0.024, deep - 0.024);
      }
    }
  },
};
