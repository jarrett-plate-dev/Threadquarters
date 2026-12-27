import { CircleGeometry, ConeGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, RingGeometry } from "three";
import { repeatableRandom } from "../../shared/canvasTexture.ts";
import { approach } from "../../shared/easing.ts";
import { buildCampfire } from "./campfire.ts";
import { buildHotTub } from "./hotTub.ts";
import { BOUNCE } from "../../../simulation/platform.ts";
import { isInUse, type Prop, type PropShop } from "./prop.ts";
import { ball, box, hoop, lump, merged, once, placed, rod, solid, tube, turned, type Part, type Triple } from "../../shared/shapes.ts";

const WOOD = "#8a6540";
const DARK_WOOD = "#5a3b24";
const METAL = "#3a3f47";
const STEEL = "#9aa1a8";
const CLOTH = "#e6dfcc";

export const GARDEN: PropShop = {
  tree: buildTree,
  pond: buildPond,
  "garden-bench": () => ({ object: solid(merged(bench())) }),
  campfire: buildCampfire,
  sunbeds: () => ({ object: solid(merged([...placed(sunbed("#3f8f98"), [-0.58, 0, 0]), ...placed(sunbed("#c9604a"), [0.58, 0, 0]), ...parasol()])) }),
  trampoline: buildTrampoline,
  "hot-tub": buildHotTub,
};

const TRUNK_TOP = 1.35;
const trunk = once(() => merged(treeTrunk()));
const crown = once(() => merged(leaves()));

function buildTree(): Prop {
  const top = solid(crown());
  top.position.y = TRUNK_TOP;
  let time = Math.random() * 10;
  return {
    object: new Group().add(solid(trunk()), top),
    update(seconds) {
      time += seconds;
      top.rotation.set(Math.sin(time * 0.9) * 0.022, Math.sin(time * 0.4) * 0.03, Math.sin(time * 1.1 + 1) * 0.028);
    },
  };
}

const treeTrunk = (): Part[] => [
  turned("#6b4a30", [[0.28, 0], [0.18, 0.12], [0.135, 0.5], [0.12, 1.2], [0.1, 1.7]], [0, 0, 0], { sides: 7 }),
  ...[0.4, 2.3, 4.6].map((angle) => rod("#6b4a30", 0.05, [Math.cos(angle) * 0.08, 0.06, Math.sin(angle) * 0.08], [Math.cos(angle) * 0.27, 0.02, Math.sin(angle) * 0.27], { sides: 5 })),
  rod("#6b4a30", 0.055, [0, 1.2, 0], [0.42, 1.7, 0.12], { sides: 5 }),
  rod("#6b4a30", 0.05, [0, 1.3, 0], [-0.4, 1.75, -0.1], { sides: 5 }),
];

/** 0 is where the branches begin. */
function leaves(): Part[] {
  const tufts: [string, number, Triple][] = [
    ["#3f6b3a", 0.62, [0.02, 0.62, -0.12]], ["#4c7f43", 0.5, [-0.55, 0.42, 0.1]], ["#457540", 0.52, [0.56, 0.42, 0.05]], ["#588f4b", 0.46, [0.08, 0.36, 0.5]],
    ["#3b6437", 0.44, [-0.18, 0.42, -0.56]], ["#5f9950", 0.5, [-0.18, 1.02, 0.12]], ["#548a49", 0.42, [0.34, 0.98, 0.14]], ["#69a657", 0.3, [0.06, 1.36, 0.06]],
  ];
  const apples: Triple[] = [[-0.3, 0.62, 0.62], [0.36, 0.66, 0.52], [0.06, 0.94, 0.62], [-0.82, 0.62, 0.36], [0.86, 0.62, 0.34], [-0.42, 1.24, 0.42], [0.5, 1.2, 0.42], [0.14, 0.28, 0.92]];
  return [
    ...tufts.map(([color, radius, at], index) => lump(color, [radius, radius * 0.86, radius], at, { turn: [index, index * 1.7, index * 0.6] })),
    ...apples.map((at) => ball("#d8433b", 0.055, at, { sides: 7 })),
  ];
}

const POND = { width: 1.42, depth: 0.95, water: 0.07 };
const RIPPLES = 4;
const RIPPLE_SECONDS = 3.6;
const place = new Matrix4();

function buildPond(): Prop {
  const water = new Mesh(new CircleGeometry(1, 28).rotateX(-Math.PI / 2).scale(POND.width, 1, POND.depth), new MeshStandardMaterial({ color: "#2c6f86", emissive: "#12465a", roughness: 0.5 }));
  water.position.y = POND.water;
  water.receiveShadow = true;
  const ripples = new InstancedMesh(new RingGeometry(0.93, 1, 28).rotateX(-Math.PI / 2), new MeshStandardMaterial({ color: "#7fc0d2", emissive: "#3f8ba0", transparent: true, opacity: 0.35, depthWrite: false }), RIPPLES);
  ripples.frustumCulled = false;
  const duck = solid(merged(rubberDuck()));
  let time = 0;
  return {
    object: new Group().add(solid(merged(waterside())), water, ripples, duck),
    update(seconds) {
      time += seconds;
      for (let index = 0; index < RIPPLES; index++) {
        const passed = time / RIPPLE_SECONDS + index / RIPPLES;
        const part = passed % 1;
        // Each time somewhere else.
        const where = Math.floor(passed) * 2.4 + index * 1.9;
        const size = 0.05 + part * 0.36;
        // At the end it sinks away under the water.
        ripples.setMatrixAt(index, place.makeScale(size, 1, size).setPosition(Math.cos(where) * 0.85, POND.water + 0.006 - part * 0.009, Math.sin(where * 1.3) * 0.45));
      }
      ripples.instanceMatrix.needsUpdate = true;
      duck.position.set(0.35 + Math.sin(time * 0.21) * 0.45, POND.water + Math.sin(time * 1.7) * 0.008, 0.2 + Math.sin(time * 0.33) * 0.25);
      duck.rotation.y = Math.sin(time * 0.24) * 1.6;
    },
  };
}

function waterside(): Part[] {
  const random = repeatableRandom(12);
  const greys = ["#8a8a86", "#76777a", "#9b978d", "#6a6c70"];
  const count = 26;
  const stones = Array.from({ length: count }, (_, index) => {
    const angle = (index / count) * 2 * Math.PI;
    const size = 0.12 + random() * 0.05;
    return lump(greys[index % greys.length]!, [size * 1.1, size * 0.85, size], [Math.cos(angle) * POND.width, 0.06, Math.sin(angle) * POND.depth], { turn: [random() * 3, random() * 3, 0] });
  });
  const lily = (x: number, z: number, radius: number, flower: string | null): Part[] => [
    // With the slice out that every lily pad has.
    { color: "#5c9a4c", shape: new CircleGeometry(radius, 12, 0.5, Math.PI * 1.75).rotateX(-Math.PI / 2).translate(x, POND.water + 0.012, z) },
    ...(flower ? [ball(flower, [0.055, 0.045, 0.055], [x, POND.water + 0.04, z], { sides: 6 }), ball("#ffd24a", 0.025, [x, POND.water + 0.08, z], { sides: 5 })] : []),
  ];
  const reed = (x: number, z: number, tall: number): Part[] => [rod("#6f9a4d", 0.014, [x, 0, z], [x * 1.03, tall, z - 0.03], { sides: 4 }), tube("#6b4426", 0.03, 0.14, [x * 1.032, tall + 0.03, z - 0.032], { sides: 6 })];
  return [
    ...stones,
    ...lily(-0.75, 0.2, 0.19, "#f0a0c4"),
    ...lily(-0.42, 0.44, 0.15, null),
    ...lily(-0.55, -0.2, 0.14, null),
    ...lily(0.72, -0.35, 0.18, "#f4efe0"),
    ...lily(0.42, -0.55, 0.13, null),
    ...reed(-1.16, -0.42, 0.72),
    ...reed(-1.05, -0.52, 0.9),
    ...reed(-0.94, -0.6, 0.66),
    ...reed(1.2, -0.38, 0.6),
    ...reed(1.1, -0.48, 0.78),
  ];
}

const rubberDuck = (): Part[] => [
  ball("#ffd24a", [0.075, 0.055, 0.1], [0, 0.03, 0], { sides: 9 }),
  ball("#ffd24a", 0.05, [0, 0.11, 0.055], { sides: 9 }),
  tube("#ff8a2b", [0, 0.022], 0.045, [0, 0.105, 0.115], { turn: [Math.PI / 2, 0, 0], sides: 6 }),
  tube("#ffd24a", [0, 0.035], 0.06, [0, 0.06, -0.1], { turn: [-0.9, 0, 0], sides: 6 }),
];

function bench(): Part[] {
  const slat = (y: number, z: number, tilt: number) => box(WOOD, [1.56, 0.035, 0.1], [0, y, z], { turn: [tilt, 0, 0] });
  return [
    ...[-0.12, 0, 0.12, 0.24].map((z) => slat(0.432, z, 0)),
    ...[0.58, 0.7, 0.82].map((y) => slat(y, -0.185 - (y - 0.58) * 0.2, 1.35)),
    ...[-0.66, 0.66].flatMap((x) => [
      box(METAL, [0.05, 0.42, 0.05], [x, 0.21, 0.22]),
      rod(METAL, 0.026, [x, 0, -0.15], [x, 0.9, -0.27]),
      box(METAL, [0.05, 0.03, 0.44], [x, 0.4, 0.03]),
      box(METAL, [0.06, 0.03, 0.46], [x, 0.64, 0.02]),
      box(METAL, [0.05, 0.22, 0.04], [x, 0.53, 0.23]),
    ]),
  ];
}

const LIES_AT = 0.36;

/** The head is away from the camera. */
function sunbed(towel: string): Part[] {
  const [width, long] = [0.78, 1.96];
  return [
    box(WOOD, [width, 0.06, long], [0, 0.24, 0]),
    ...[-0.3, 0.3].flatMap((x) => [-0.8, 0.8].map((z) => box(DARK_WOOD, [0.07, 0.22, 0.07], [x, 0.11, z]))),
    box(CLOTH, [width - 0.06, 0.08, long - 0.06], [0, 0.31, 0]),
    box(towel, [width - 0.2, 0.012, 1.5], [0, LIES_AT - 0.006, 0.12]),
    ...[-0.4, 0, 0.4].map((z) => box(CLOTH, [width - 0.2, 0.0125, 0.08], [0, LIES_AT - 0.0055, 0.12 + z * 1.4])),
    box(towel, [0.5, 0.07, 0.26], [0, LIES_AT + 0.02, -0.8]),
  ];
}

/** Between the two, with something cold on the little table round its pole. Small and far back: from above it would hide their heads. */
function parasol(): Part[] {
  const [high, wide, z] = [2.35, 0.62, -0.37];
  const wedges = 8;
  return [
    tube(METAL, [0.1, 0.16], 0.08, [0, 0.04, z]),
    rod(CLOTH, 0.022, [0, 0.05, z], [0, high, z]),
    tube(DARK_WOOD, 0.17, 0.03, [0, 0.5, z], { sides: 14 }),
    tube("#ffb35a", [0.035, 0.022], 0.1, [0.09, 0.565, z + 0.06], { sides: 8 }),
    rod("#d8433b", 0.006, [0.09, 0.58, z + 0.06], [0.12, 0.7, z + 0.05], { sides: 4 }),
    tube("#8fd36a", [0.035, 0.022], 0.1, [-0.09, 0.565, z + 0.07], { sides: 8 }),
    ...Array.from({ length: wedges }, (_, index): Part => ({
      color: index % 2 ? CLOTH : "#c9604a",
      shape: new ConeGeometry(wide, 0.26, 3, 1, false, (index / wedges) * 2 * Math.PI, (2 * Math.PI) / wedges).translate(0, high - 0.13, z),
    })),
    ball("#c9a04e", 0.04, [0, high + 0.03, z], { sides: 6 }),
  ];
}

const TRAMPOLINE = { radius: 1.2, height: 0.5, mat: 0.93 };
const DENT = 0.17;

function buildTrampoline(): Prop {
  const mat = solid(merged(dentedMat()));
  mat.position.y = TRAMPOLINE.height;
  let [time, dent] = [0, 0];
  return {
    object: new Group().add(solid(merged(trampoline())), mat),
    update(seconds, doing) {
      const isBusy = isInUse(doing);
      time = isBusy ? time + seconds : 0;
      const pushed = isBusy ? Math.max(0, Math.cos(time * BOUNCE.perSecond * 2 * Math.PI)) ** 4 : 0;
      dent = approach(dent, pushed, 30, seconds);
      mat.scale.y = 0.02 + dent * DENT;
    },
  };
}

/** One metre deep, to be made as shallow as it has to be. */
function dentedMat(): Part[] {
  const outline = [1, 0.8, 0.6, 0.4, 0.2, 0.001].map((part) => [part * TRAMPOLINE.mat, -((1 - part) ** 1.3)] as const);
  // From the rim down, so that it is seen from above.
  return [turned("#3b414b", outline, [0, 0, 0], { sides: 24 })];
}

function trampoline(): Part[] {
  const { radius, height, mat } = TRAMPOLINE;
  const legs = 6;
  const pads = 12;
  return [
    hoop(STEEL, radius - 0.05, 0.05, [0, height - 0.02, 0], { sides: 28 }),
    ...Array.from({ length: pads }, (_, index) => {
      const angle = (index / pads) * 2 * Math.PI;
      const [middle, wide] = [(radius + mat) / 2 - 0.005, radius - mat - 0.01];
      return box(index % 2 ? "#2f62b0" : "#3a78cc", [middle * 0.545, 0.05, wide], [Math.sin(angle) * middle, height + (index % 2) * 0.006, Math.cos(angle) * middle], { turn: [0, angle, 0] });
    }),
    ...Array.from({ length: legs }, (_, index) => {
      const angle = ((index + 0.5) / legs) * 2 * Math.PI;
      const [x, z] = [Math.sin(angle) * (radius - 0.06), Math.cos(angle) * (radius - 0.06)];
      return rod(STEEL, 0.028, [x, 0, z], [x, height - 0.03, z]);
    }),
    hoop(STEEL, radius - 0.06, 0.04, [0, 0.03, 0], { sides: 28 }),
  ];
}
