import { Group, Mesh, MeshBasicMaterial, PlaneGeometry, type Texture } from "three";
import { paintable } from "../../shared/canvasTexture.ts";
import type { Prop } from "./prop.ts";
import { ball, box, glowing, merged, pools, shining, solid, type Part } from "../../shared/shapes.ts";

const DARK = "#25282e";
const STEEL = "#9aa1a8";
const TEAL = "#2f6f78";
const DARK_TEAL = "#1f4b52";

const MACHINE = { width: 0.9, height: 1.85, back: -0.38, front: 0.36 };
const WINDOW = { x: -0.09, y: 1.08, width: 0.62, height: 1.1 };
/** Nobody sells these. */
const PACKS = [["BLORPS", "#d8433b"], ["KRUNKLO", "#e0a92e"], ["WOBBLETS", "#5fbf6a"], ["ZINGAROO", "#4f8fd0"], ["NOMINOS", "#c65cb0"], ["MOONCHEW", "#ff8a2b"], ["FIZZLETS", "#3fb5a3"]] as const;
const SHELVES = 5;
const PER_SHELF = 4;

/** While somebody pushes its buttons, something falls out so often, and takes so long to fall. */
const SELLS_EVERY = 2.6;
const FALLS_IN = 0.45;

export function buildSnackMachine(): Prop {
  const { front } = MACHINE;
  const display = new Mesh(new PlaneGeometry(WINDOW.width, WINDOW.height), new MeshBasicMaterial({ map: fullShelves(), toneMapped: false }));
  display.position.set(WINDOW.x, WINDOW.y, front + 0.006);
  const pack = solid(merged([box("#e0a92e", [0.11, 0.13, 0.05], [0, 0, 0]), box("#fff6dd", [0.112, 0.04, 0.052], [0, 0, 0])]));
  pack.visible = false;
  let time = 0;
  return {
    object: new Group().add(solid(merged(machine())), display, glowing(merged(lights())), shining(pools("#8a7448", 0.8, [WINDOW.x, 0.015, 0.55])), pack),
    update(seconds, doing) {
      time = doing.includes("operate") ? (time + seconds) % SELLS_EVERY : 0;
      const part = (time - SELLS_EVERY / 2) / FALLS_IN;
      pack.visible = part > 0;
      const fallen = Math.min(1, part);
      pack.position.set(WINDOW.x + 0.05, 1.3 - fallen * fallen * 1.02, front + 0.03);
      pack.rotation.z = fallen * 5;
    },
  };
}

function fullShelves(): Texture {
  const [width, height] = [310, 550];
  const { texture, paint } = paintable(width, height);
  const light = paint.createLinearGradient(0, 0, 0, height);
  light.addColorStop(0, "#fff3d0");
  light.addColorStop(1, "#c9a765");
  paint.fillStyle = light;
  paint.fillRect(0, 0, width, height);
  paint.textAlign = "center";
  paint.font = 'italic 600 21px "Barlow Condensed"';
  const [across, up] = [width / PER_SHELF, height / SHELVES];
  const [wide, tall] = [across - 18, up - 36];
  for (let index = 0; index < PER_SHELF * SHELVES; index++) {
    const [column, row] = [index % PER_SHELF, Math.floor(index / PER_SHELF)];
    const [name, color] = PACKS[(index * 3 + row) % PACKS.length]!;
    const [x, y] = [column * across + 9, row * up + 16];
    paint.fillStyle = "rgb(60 40 20 / 0.35)";
    paint.fillRect(x + 5, y + 5, wide, tall);
    paint.fillStyle = color;
    paint.fillRect(x, y, wide, tall);
    paint.fillStyle = "#fffbe8";
    paint.fillRect(x, y + 22, wide, 24);
    paint.fillStyle = "#1d1f23";
    paint.fillText(name, x + wide / 2, y + 41, wide - 4);
  }
  paint.fillStyle = "#4a3423";
  for (let row = 1; row <= SHELVES; row++) paint.fillRect(0, row * up - 18, width, 12);
  return texture;
}

function machine(): Part[] {
  const { width, height, front, back } = MACHINE;
  const [depth, middle] = [front - back, (front + back) / 2];
  const keys = Array.from({ length: 9 }, (_, index) => box("#d8d2c2", [0.03, 0.03, 0.02], [0.3 + (index % 3) * 0.04, 1.24 - Math.floor(index / 3) * 0.045, front + 0.012]));
  return [
    box(TEAL, [width, height - 0.08, depth], [0, height / 2 + 0.02, middle]),
    box(DARK, [width - 0.06, 0.08, depth - 0.06], [0, 0.04, middle]),
    box("#c9d6d2", [WINDOW.width + 0.06, WINDOW.height + 0.06, 0.006], [WINDOW.x, WINDOW.y, front + 0.002]),
    // Where you pay, and where it comes out.
    box(DARK_TEAL, [0.16, 0.62, 0.02], [0.34, 1.2, front + 0.005]),
    ...keys,
    box("#c9a04e", [0.07, 0.012, 0.02], [0.34, 1.02, front + 0.012]),
    box(DARK, [0.6, 0.2, 0.02], [WINDOW.x, 0.32, front + 0.002]),
    box(STEEL, [0.6, 0.03, 0.03], [WINDOW.x, 0.43, front + 0.012]),
    // On top: where the warm air goes, and stock that didn't go in.
    ...Array.from({ length: 6 }, (_, index) => box(DARK_TEAL, [0.3, 0.012, 0.025], [0.22, height - 0.016, -0.28 + index * 0.06])),
    box("#b98a5a", [0.36, 0.16, 0.3], [-0.2, height + 0.06, -0.16], { turn: [0, 0.2, 0] }),
    box("#d9c39a", [0.05, 0.162, 0.302], [-0.2, height + 0.06, -0.16], { turn: [0, 0.2, 0] }),
  ];
}

function lights(): Part[] {
  const { front } = MACHINE;
  return [
    box("#ffd98a", [0.86, 0.12, 0.02], [0, 1.73, front + 0.006]),
    ...["#d8433b", "#e0702e", "#5f9a4a", "#3f7fc0", "#a84f98"].map((color, index) => ball(color, [0.045, 0.045, 0.012], [-0.3 + index * 0.15, 1.73, front + 0.016], { sides: 10 })),
    box("#5fe08a", [0.11, 0.05, 0.02], [0.34, 1.4, front + 0.012]),
  ];
}
