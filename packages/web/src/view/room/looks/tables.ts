import { Group, Mesh, MeshStandardMaterial, type Object3D } from "three";
import type { GoodId } from "@office/core";
import { TABLE } from "../../../simulation/desk.ts";
import { box, hoop, merged, solid, tube, turned, type Part } from "../../shared/shapes.ts";
import { onceEach } from "./onceEach.ts";

const METAL = "#1f2125";
const STEEL = "#33363d";
const GOLD = "#d8a93c";
const DARK_WOOD = "#2a150c";
const DRAWERS = "#241109";
/** What you can buy is bigger than where people sit. Hands and seats stay with TABLE. */
const WIDE = { width: 3.1, depth: 1.3 };
const { height } = TABLE;
const BANKERS_LAMP = { x: -1.31, z: -0.44 };
const TROPHY = { x: 1.3, z: 0.42 };

const golden = new MeshStandardMaterial({ vertexColors: true, roughness: 0.28, metalness: 0.35 });

/** The table of a desk with everything that always lies on it, around the middle of the floor. */
export const tableFor = (good: GoodId | null): Object3D => drawn(good).clone();

const drawn = onceEach((good: GoodId | null): Object3D => {
  switch (good) {
    case "wide-desks":
      return solid(merged(wideTable()));
    case "boss-desks": {
      const gold = new Mesh(merged(bossGold()), golden);
      gold.castShadow = gold.receiveShadow = true;
      return new Group().add(solid(merged(bossTable())), gold);
    }
    default:
      return solid(merged(asBuilt()));
  }
});

/** Left and right, or front and back. */
const BOTH = [-1, 1] as const;
const corners = (x: number, z: number): [x: number, z: number][] => BOTH.flatMap((side) => BOTH.map((way): [number, number] => [side * x, way * z]));

const keyboard = box("#33363c", [0.44, 0.02, 0.14], [0, height + 0.01, -0.34]);
const papers = [box("#d8d2c2", [0.23, 0.012, 0.31], [0.62, height + 0.006, 0.05]), box("#c9c2b0", [0.23, 0.012, 0.31], [0.66, height + 0.018, 0.08])];

function asBuilt(): Part[] {
  const { width, depth } = TABLE;
  return [
    box("#6e4a30", [width, 0.05, depth], [0, height - 0.025, 0]),
    ...corners(width / 2 - 0.12, depth / 2 - 0.1).map(([x, z]) => box(METAL, [0.07, height - 0.05, 0.07], [x, (height - 0.05) / 2, z])),
    keyboard, ...papers,
    box("#9e3b34", [0.08, 0.1, 0.08], [0.42, height + 0.05, -0.3]),
  ];
}

const mug = (color: string, x: number, z: number, turn: number): Part[] => [
  tube(color, [0.045, 0.038], 0.1, [x, height + 0.05, z], { sides: 12 }),
  tube("#2a1710", 0.037, 0.004, [x, height + 0.099, z], { sides: 12 }),
  hoop(color, 0.028, 0.014, [x + Math.cos(turn) * 0.052, height + 0.052, z - Math.sin(turn) * 0.052], { turn: [Math.PI / 2, turn, 0], sides: 10 }),
];

/** A lighter top with a dark edge, on two frames of steel. */
function wideTable(): Part[] {
  const { width, depth } = WIDE;
  const [x, z] = [width / 2 - 0.22, depth / 2 - 0.08];
  return [
    box("#8a5f3c", [width, 0.035, depth], [0, height - 0.0175, 0]),
    box("#4a2f1f", [width - 0.04, 0.03, depth - 0.04], [0, height - 0.05, 0]),
    ...BOTH.flatMap((side) => [0.025, height - 0.09].map((y) => box(METAL, [0.09, 0.05, depth - 0.1], [side * x, y, 0]))),
    ...corners(x, z).map(([x, z]) => box(STEEL, [0.09, height - 0.1, 0.07], [x, height / 2, z])),
    box(STEEL, [x * 2, 0.07, 0.04], [0, height - 0.14, 0]),
    // Where all the cables go.
    box(METAL, [0.7, 0.06, 0.18], [0, height - 0.16, 0.12]),
    keyboard, ...papers,
    // A mouse.
    box("#33363c", [0.05, 0.02, 0.08], [0.3, height + 0.01, -0.33]),
    ...mug("#9e3b34", 0.45, -0.33, 0.6),
    ...mug("#d8d2c2", 0.59, -0.25, -0.5),
    ...mug("#3f7d74", 0.58, -0.45, 2.4),
  ];
}

function bossTable(): Part[] {
  const { width, depth } = WIDE;
  const x = width / 2 - 0.42;
  return [
    box(DARK_WOOD, [width - 0.03, 0.07, depth - 0.03], [0, height - 0.036, 0]),
    // Leather, not quite up to the edge.
    box("#16372a", [width - 0.5, 0.006, depth - 0.34], [0, height, 0]),
    // Drawers on both sides, with room for knees in between.
    ...BOTH.map((side) => box(DRAWERS, [0.5, 0.42, depth - 0.3], [side * x, height - 0.28, 0])),
    ...corners(x, depth / 2 - 0.145).flatMap(([x, z]) => [0.18, 0.39].map((down) => box("#371c10", [0.42, 0.16, 0.02], [x, height - down, z]))),
    box(DRAWERS, [x * 2, 0.3, 0.03], [0, height - 0.22, depth / 2 - 0.22]),
    keyboard, ...papers,
    ...mug("#17181c", 0.44, -0.32, 0.6),
    // The shade of the lamp: half a tube, open below.
    tube("#1f8a50", 0.085, 0.4, [BANKERS_LAMP.x, height + 0.35, BANKERS_LAMP.z], { turn: [0, 0, Math.PI / 2], sides: 10 }),
    // What the trophy stands on.
    box("#15110f", [0.15, 0.07, 0.15], [TROPHY.x, height + 0.035, TROPHY.z]),
  ];
}

function bossGold(): Part[] {
  const { width, depth } = WIDE;
  const { x: lampX, z: lampZ } = BANKERS_LAMP;
  const { x: cupX, z: cupZ } = TROPHY;
  /** A frame around the middle of the table. */
  const edging = (width: number, depth: number, y: number, high: number, thick: number) =>
    BOTH.flatMap((side) => [box(GOLD, [width, high, thick], [0, y, side * (depth - thick) / 2]), box(GOLD, [thick, high, depth], [side * (width - thick) / 2, y, 0])]);
  return [
    ...edging(width, depth, height - 0.03, 0.03, 0.025),
    ...edging(width - 0.46, depth - 0.3, height + 0.001, 0.008, 0.02),
    ...corners(width / 2 - 0.2, depth / 2 - 0.18).map(([x, z]) => turned(GOLD, [[0.07, 0], [0.07, 0.03], [0.035, 0.06], [0.05, 0.14], [0.035, 0.2], [0.065, 0.23], [0.065, 0.26]], [x, 0, z], { sides: 10 })),
    ...corners(width / 2 - 0.42, depth / 2 - 0.13).flatMap(([x, z]) => [0.18, 0.39].map((down) => box(GOLD, [0.12, 0.025, 0.03], [x, height - down, z]))),
    tube(GOLD, [0.06, 0.085], 0.03, [lampX, height + 0.015, lampZ], { sides: 14 }),
    tube(GOLD, 0.012, 0.42, [lampX, height + 0.23, lampZ], { sides: 8 }),
    tube(GOLD, 0.02, 0.44, [lampX, height + 0.43, lampZ], { turn: [0, 0, Math.PI / 2], sides: 8 }),
    // A cup with two ears.
    turned(GOLD, [[0.05, 0], [0.05, 0.015], [0.015, 0.035], [0.015, 0.08], [0.05, 0.1], [0.085, 0.16], [0.09, 0.23], [0.078, 0.23], [0.06, 0.15], [0, 0.12]], [cupX, height + 0.07, cupZ], { sides: 14 }),
    ...BOTH.map((side) => hoop(GOLD, 0.04, 0.016, [cupX + side * 0.095, height + 0.24, cupZ], { turn: [Math.PI / 2, 0, 0], sides: 12 })),
  ];
}
