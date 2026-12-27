import { Color, Group, InstancedMesh, Matrix4, Quaternion, Vector3 } from "three";
import { repeatableRandom } from "../../shared/canvasTexture.ts";
import type { Prop } from "./prop.ts";
import { GLOWING_COPIES, ball, box, glass, glowing, lump, merged, rod, solid, tube, type Part } from "../../shared/shapes.ts";

const WOOD = "#59351f";
const DARK = "#25282e";
const TANK = { width: 1.46, depth: 0.46, bottom: 0.64, top: 1.24 };
const WATER = TANK.top - 0.05;
const FISH = ["#ff8a2b", "#ffd24a", "#ff8a2b", "#f066a8", "#6fd0f0", "#ff5a4a", "#ffd24a"];

const matrix = new Matrix4();
const turn = new Quaternion();
const at = new Vector3();
const life = new Vector3(1, 1, 1);
const UP = new Vector3(0, 1, 0);

export function buildAquarium(): Prop {
  const fish = new InstancedMesh(merged(oneFish()), GLOWING_COPIES, FISH.length);
  fish.frustumCulled = false;
  FISH.forEach((color, index) => fish.setColorAt(index, new Color(color)));
  let time = 0;
  return {
    object: new Group().add(solid(merged([...stand(), ...underWater()])), glowing(merged(lightBehind())), fish, glass(merged(tank()))),
    update(seconds) {
      time += seconds;
      for (let index = 0; index < fish.count; index++) {
        const [speed, reach] = [0.35 + (index % 3) * 0.12, 0.4 + (index % 4) * 0.06];
        const way = time * speed + index * 1.9;
        at.set(Math.sin(way) * reach, TANK.bottom + 0.16 + (index / FISH.length) * 0.34 + Math.sin(way * 2.3) * 0.03, Math.sin(way * 0.7 + index) * 0.13);
        // Nose first, and wagging a little.
        const facing = Math.cos(way) > 0 ? 0 : Math.PI;
        turn.setFromAxisAngle(UP, facing + Math.sin(time * 9 + index) * 0.25);
        fish.setMatrixAt(index, matrix.compose(at, turn, life));
      }
      fish.instanceMatrix.needsUpdate = true;
    },
  };
}

/** Swims to the right. */
const oneFish = (): Part[] => [
  ball("#ffffff", [0.062, 0.04, 0.02], [0, 0, 0], { sides: 8 }),
  tube("#d8d8d8", [0, 0.036], 0.06, [-0.075, 0, 0], { turn: [0, 0, -Math.PI / 2], sides: 4 }),
  box("#fff6dd", [0.016, 0.068, 0.034], [0.012, 0, 0]),
  box("#101318", [0.012, 0.014, 0.04], [0.04, 0.01, 0]),
];

function stand(): Part[] {
  const { width, depth, bottom, top } = TANK;
  const [x, z] = [width / 2, depth / 2];
  return [
    box(WOOD, [1.5, bottom - 0.06, 0.48], [0, (bottom - 0.06) / 2 + 0.03, 0]),
    box("#6e4a30", [1.5, 0.04, 0.5], [0, bottom - 0.02, 0]),
    ...[-0.37, 0.37].flatMap((middle) => [box("#6e4a30", [0.68, bottom - 0.2, 0.016], [middle, bottom / 2, 0.242]), box("#c9a04e", [0.02, 0.12, 0.016], [middle * 0.2, bottom / 2 + 0.05, 0.25 - 0.004])]),
    ...[-x, x].flatMap((x) => [-z, z].map((z) => box(DARK, [0.02, top - bottom, 0.02], [x, (top + bottom) / 2, z]))),
    ...[-z, z].map((z) => box(DARK, [width + 0.02, 0.025, 0.02], [0, top, z])),
    ...[-x, x].map((x) => box(DARK, [0.02, 0.025, depth], [x, top, 0])),
    // The lamp over it.
    box(DARK, [width, 0.05, 0.1], [0, top + 0.03, -z + 0.05]),
  ];
}

function underWater(): Part[] {
  const { bottom } = TANK;
  const random = repeatableRandom(4);
  const weed = (x: number, z: number, tall: number, color: string) => [-1, 0, 1].map((blade) => rod(color, 0.012, [x + blade * 0.02, bottom, z], [x + blade * 0.055, bottom + tall * (1 - Math.abs(blade) * 0.25), z + 0.01], { sides: 4 }));
  return [
    ...Array.from({ length: 9 }, () => lump(["#8d949e", "#b98a6a", "#6f7680"][Math.floor(random() * 3)]!, 0.02 + random() * 0.03, [random() * 1.3 - 0.65, bottom + 0.065, random() * 0.34 - 0.17])),
    ...weed(-0.58, -0.08, 0.42, "#58b35c"),
    ...weed(-0.46, 0.06, 0.28, "#7fce62"),
    ...weed(0.6, -0.02, 0.44, "#58b35c"),
    ...weed(0.22, -0.12, 0.34, "#c25a86"),
    // Somebody lives here.
    ...[0, 0.17].flatMap((x) => [tube("#b9a5a0", 0.045, 0.2, [-0.18 + x, bottom + 0.15, -0.04], { sides: 8 }), tube("#c2563f", [0, 0.062], 0.09, [-0.18 + x, bottom + 0.29, -0.04], { sides: 8 })]),
    box("#a8948f", [0.16, 0.13, 0.05], [-0.095, bottom + 0.12, -0.04]),
    box("#33261b", [0.045, 0.07, 0.054], [-0.095, bottom + 0.09, -0.04]),
  ];
}

const lightBehind = (): Part[] => {
  const { width, depth, bottom, top } = TANK;
  const shades = ["#1d5c80", "#2a7ba3", "#3f9cc4", "#6cc0dd"];
  const tall = (WATER - bottom) / shades.length;
  return [box("#c79d5c", [width - 0.04, 0.06, depth - 0.03], [0, bottom + 0.03, 0]), ...shades.map((color, index) => box(color, [width - 0.03, tall, 0.01], [0, bottom + tall * (index + 0.5), -depth / 2 + 0.012])), box("#eafaff", [width - 0.1, 0.012, 0.07], [0, top, -depth / 2 + 0.055])];
};

function tank(): Part[] {
  const { width, depth, bottom, top } = TANK;
  return [
    box("#4fb0dc", [width - 0.02, WATER - bottom, depth - 0.02], [0, (WATER + bottom) / 2, 0]),
    box("#cfe6ee", [width, top - bottom, 0.008], [0, (top + bottom) / 2, depth / 2]),
  ];
}
