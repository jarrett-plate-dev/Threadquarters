import { CylinderGeometry, Group, InstancedMesh, Matrix4, type BufferGeometry } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { between } from "../../cartoon/bits.ts";
import { approach } from "../../shared/easing.ts";
import { Flying, MATT } from "./flying.ts";
import type { Prop } from "./prop.ts";
import { PAINTED_COPIES, box, merged, rod, solid, tube, type Part } from "../../shared/shapes.ts";

const DARK = "#25282e";
const STEEL = "#9aa1a8";
const RED = "#b0352c";

const CHEST = { width: 1.1, depth: 0.5, height: 1, columns: 2, rows: 6 };
const DRAWER = { width: 0.5, height: 0.118, depth: 0.36 };
const OPENS = 0.27;
const SPEED = 9;
/** Seconds until another drawer has its turn. */
const SEARCHES = 0.55;

const place = new Matrix4();

/** Somebody looks for something in all of its drawers, and it isn't what flies out. */
export function buildToolChest(): Prop {
  const drawers = new InstancedMesh(merged(drawer()), PAINTED_COPIES, CHEST.columns * CHEST.rows);
  drawers.castShadow = drawers.receiveShadow = true;
  drawers.frustumCulled = false;
  /** How far each of them is, from 0 to 1. */
  const open = Array.from({ length: drawers.count }, () => 0);
  const papers = new Flying({ shape: merged([box("#ffffff", [0.17, 0.006, 0.24], [0, 0, 0])]), paint: MATT, count: 8, gravity: 2.6, drag: 0.9, tumbles: true, sizeAt: goneAtTheEnd, colors: ["#e2dac6", "#f4efe0", "#cfe0ee"] });
  const socks = new Flying({ shape: sock(), paint: MATT, count: 6, gravity: 4.5, drag: 0.3, tumbles: true, sizeAt: goneAtTheEnd, colors: ["#d8433b", "#5fbf6a", "#e0a92e", "#4f8fd0", "#c65cb0"] });
  let [searched, sinceSearch] = [0, 0];

  const arrange = () => {
    for (let index = 0; index < drawers.count; index++) drawers.setMatrixAt(index, place.makeTranslation(xOf(index), yOf(index), CHEST.depth / 2 - 0.028 + open[index]! * OPENS));
    drawers.instanceMatrix.needsUpdate = true;
  };
  const searchAnother = () => {
    searched = (searched + 1 + Math.floor(Math.random() * (drawers.count - 1))) % drawers.count;
    const [x, y, z] = [xOf(searched), yOf(searched), CHEST.depth / 2 + 0.1];
    papers.launch(x, y, z, between(-0.6, 0.6), between(1.7, 2.4), between(-0.3, 0.6), between(0.8, 1.1), 1.7);
    if (Math.random() < 0.7) socks.launch(x, y, z, between(-0.9, 0.9), between(2, 2.8), between(0, 0.8), between(0.8, 1.2), 1.4);
  };
  arrange();
  return {
    object: new Group().add(solid(merged(chest())), drawers, papers.object, socks.object),
    update(seconds, doing) {
      papers.update(seconds);
      socks.update(seconds);
      const isSearching = doing.includes("file");
      if (!isSearching && open.every(isShut)) return;
      sinceSearch += seconds;
      if (isSearching && sinceSearch > SEARCHES) {
        sinceSearch = 0;
        searchAnother();
      }
      for (let index = 0; index < open.length; index++) open[index] = approach(open[index]!, isSearching && index === searched ? 1 : 0, SPEED, seconds);
      arrange();
    },
  };
}

const goneAtTheEnd = (part: number): number => Math.min(1, (1 - part) * 6);
const isShut = (open: number): boolean => open < 0.002;

const xOf = (index: number): number => ((index % CHEST.columns) - 0.5) * (DRAWER.width + 0.02);
const yOf = (index: number): number => CHEST.height - 0.13 - Math.floor(index / CHEST.columns) * (DRAWER.height + 0.012);

/** 0 is the middle of its front. */
function drawer(): Part[] {
  const { width, height, depth } = DRAWER;
  const inside = height * 0.7;
  const z = -depth / 2;
  return [
    box("#c03d33", [width, height, 0.025], [0, 0, 0]),
    box(STEEL, [width - 0.1, 0.022, 0.03], [0, height / 2 - 0.022, 0.012]),
    box(DARK, [width - 0.04, 0.01, depth], [0, -inside / 2, z]),
    ...[-1, 1].map((side) => box("#7e2420", [0.01, inside, depth], [side * (width / 2 - 0.025), 0, z])),
    ...["#d8d2c2", "#4f8fd0", "#e0a92e", "#5fbf6a"].map((color, index) => box(color, [0.085, 0.05, 0.2], [-0.16 + index * 0.107, -0.015, -0.14], { turn: [0, index * 0.4, 0] })),
  ];
}

function chest(): Part[] {
  const { width, depth, height } = CHEST;
  const wheels = [-1, 1].flatMap((side) => [-0.16, 0.16].map((z) => tube(DARK, 0.045, 0.04, [side * (width / 2 - 0.08), 0.045, z], { turn: [0, 0, Math.PI / 2], sides: 10 })));
  return [
    ...wheels,
    box(RED, [width, height - 0.13, depth - 0.05], [0, (height - 0.13) / 2 + 0.08, -0.02]),
    box(DARK, [width - 0.04, 0.8, 0.01], [0, 0.53, depth / 2 - 0.044]),
    box("#8a2a24", [width, 0.05, depth - 0.02], [0, height - 0.025, -0.01]),
    box("#2b2f36", [width - 0.08, 0.012, depth - 0.1], [0, height + 0.002, -0.01]),
    rod(STEEL, 0.014, [width / 2 - 0.02, 0.86, -0.14], [width / 2 - 0.02, 0.86, 0.12]),
    // What didn't fit in any of them.
    box(STEEL, [0.03, 0.014, 0.24], [-0.3, height + 0.014, 0.02], { turn: [0, 1.1, 0] }),
    rod("#e0a92e", 0.018, [-0.1, height + 0.025, 0.08], [0, height + 0.025, 0.02]),
    rod(STEEL, 0.008, [0, height + 0.025, 0.02], [0.12, height + 0.025, -0.05]),
    tube("#4f8f8a", 0.045, 0.1, [0.36, height + 0.055, -0.08]),
    tube("#2a1a10", 0.037, 0.004, [0.36, height + 0.106, -0.08]),
  ];
}

const sock = (): BufferGeometry =>
  mergeGeometries([new CylinderGeometry(0.035, 0.035, 0.16, 6).translate(0, 0.05, 0), new CylinderGeometry(0.036, 0.025, 0.11, 6).rotateX(Math.PI / 2).translate(0, -0.035, 0.05)]);
