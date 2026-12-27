import { Color, Group, InstancedMesh, Matrix4 } from "three";
import { PIECES } from "../../../simulation/pieces.ts";
import { between } from "../../cartoon/bits.ts";
import { BRIGHT, Flying, MISTY, PUFF } from "./flying.ts";
import { isInUse, type Prop, type PropShop } from "./prop.ts";
import { PAINTED_COPIES, ball, box, glass, glowing, hoop, merged, once, placed, rod, solid, tube, turned, type Part, type Triple } from "../../shared/shapes.ts";
import { buildTestChamber } from "./testChamber.ts";

const WHITE = "#d9dcdc";
const GREY = "#9aa1a8";
const METAL = "#50545c";
const DARK = "#25282e";
const LIQUIDS = { green: "#5fe08a", blue: "#4fb4f0", pink: "#f066a8", orange: "#ffa53a", violet: "#a77cf5" };

const BENCH = { width: 2.4, depth: 0.9, height: 0.9 };

export const LAB: PropShop = { "lab-bench": buildLabBench, "test-chamber": buildTestChamber, mainframe: buildMainframe };

/** Somebody bends over from this far to look into a microscope. */
const EYES_REACH = 0.52;
const microscopes = (PIECES["lab-bench-1"]!.uses ?? [])
  .filter(({ poses }) => poses.includes("peer"))
  .map(({ at }) => ({ x: at.x + Math.sin(at.facing) * EYES_REACH, z: at.z + Math.cos(at.facing) * EYES_REACH, facing: at.facing }));

/** Where the big flask stands, and how high it is. */
const FLASK: Triple = [0.02, BENCH.height, 0.02];
const FLASK_MOUTH = 0.44;
const PUFFS_PER_SECOND = 7;

const labBench = once(() => merged([...cupboards(), ...placed(labThings(), [0, BENCH.height, 0]), ...microscopes.flatMap(({ x, z, facing }) => placed(microscope(), [x, BENCH.height, z], facing))]));
const labLiquids = once(() => merged(placed(liquids(), [0, BENCH.height, 0])));
const labGlass = once(() => merged(placed(flasks(), [0, BENCH.height, 0])));

function buildLabBench(): Prop {
  const cradle = new Cradle([-0.98, BENCH.height, -0.2]);
  const puffs = new Flying({ shape: PUFF, paint: MISTY, count: 18, gravity: -0.25, drag: 0.8, sizeAt: (part) => Math.sin(Math.PI * Math.min(1, part * 0.9 + 0.1)), colors: [LIQUIDS.green, "#b7f5c9"] });
  const drops = new Flying({ shape: PUFF, paint: BRIGHT, count: 14, gravity: 2.6, sizeAt: () => 1, colors: [LIQUIDS.green, "#c8ffd8"] });
  return {
    object: new Group().add(solid(labBench()), glowing(labLiquids()), glass(labGlass()), cradle.object, puffs.object, drops.object),
    update(seconds, doing) {
      cradle.update(seconds);
      if (doing.includes("mix")) {
        const [x, y, z] = FLASK;
        for (let left = puffs.due(seconds, PUFFS_PER_SECOND); left > 0; left--) puffs.launch(x, y + FLASK_MOUTH, z, between(-0.12, 0.12), between(0.25, 0.6), between(-0.12, 0.12), between(0.16, 0.34), between(1.2, 2));
        for (let left = drops.due(seconds, PUFFS_PER_SECOND); left > 0; left--) drops.launch(x, y + FLASK_MOUTH, z, between(-0.35, 0.35), between(0.7, 1.3), between(-0.35, 0.35), between(0.02, 0.05), 0.75);
      }
      puffs.update(seconds);
      drops.update(seconds);
    },
  };
}

function cupboards(): Part[] {
  const { width, depth, height } = BENCH;
  const doors = [-0.9, -0.3, 0.3, 0.9];
  return [
    box("#e6e8e8", [width, 0.05, depth], [0, height - 0.025, 0]),
    box(GREY, [width - 0.04, 0.03, depth - 0.04], [0, height - 0.065, 0]),
    box(DARK, [width - 0.2, 0.1, depth - 0.24], [0, 0.05, 0]),
    box(WHITE, [width - 0.1, height - 0.18, depth - 0.14], [0, 0.46, 0]),
    ...[-1, 1].flatMap((side) =>
      doors.flatMap((x, index) => [
        box(index % 2 ? "#4f8f98" : "#467f8a", [0.55, 0.64, 0.02], [x, 0.46, (side * (depth - 0.14)) / 2]),
        box("#e6e8e8", [0.18, 0.025, 0.03], [x, 0.7, side * (depth / 2 - 0.055)]),
      ]),
    ),
  ];
}

/** Everything that isn't glass. 0 is the top of the bench. */
function labThings(): Part[] {
  const rackAt: Triple = [0.98, 0, 0.2];
  return [
    // A burner under the big flask.
    tube(DARK, 0.1, 0.02, [FLASK[0], 0.01, FLASK[2]]),
    tube(METAL, 0.025, 0.1, [FLASK[0], 0.06, FLASK[2]]),
    ...[0, 2.1, 4.2].map((angle) => rod(METAL, 0.008, [FLASK[0] + Math.cos(angle) * 0.13, 0, FLASK[2] + Math.sin(angle) * 0.13], [FLASK[0] + Math.cos(angle) * 0.08, 0.14, FLASK[2] + Math.sin(angle) * 0.08], { sides: 5 })),
    hoop(METAL, 0.09, 0.012, [FLASK[0], 0.14, FLASK[2]]),
    // The rack for the test tubes.
    ...[0.03, 0.12].map((y) => box("#c79a62", [0.34, 0.015, 0.09], [rackAt[0], y, rackAt[2]])),
    ...[-0.165, 0.165].map((x) => box("#c79a62", [0.015, 0.14, 0.09], [rackAt[0] + x, 0.07, rackAt[2]])),
    ...cradleFrame([-0.98, 0, -0.2]),
    // Notes, and what somebody forgot to eat.
    box("#e2dac6", [0.21, 0.006, 0.28], [-0.92, 0.004, 0.18], { turn: [0, 0.25, 0] }),
    ...[-0.07, -0.02, 0.03].map((z) => box("#7f8f9c", [0.14, 0.002, 0.012], [-0.92 + z * 0.25, 0.009, 0.18 + z], { turn: [0, 0.25, 0] })),
    tube("#d98a5a", 0.055, 0.03, [0.98, 0.02, -0.22]),
    hoop("#e78fb0", 0.04, 0.035, [0.98, 0.038, -0.22], { sides: 12 }),
  ];
}

function microscope(): Part[] {
  const cream = "#e9e4d6";
  return [
    box(DARK, [0.22, 0.035, 0.28], [0, 0.0175, 0.05]),
    box(cream, [0.1, 0.27, 0.08], [0, 0.17, 0.14]),
    box(cream, [0.1, 0.09, 0.24], [0, 0.32, 0.06]),
    box(DARK, [0.17, 0.02, 0.15], [0, 0.13, 0.02]),
    box("#9fd8ee", [0.06, 0.006, 0.1], [0, 0.144, 0]),
    tube(METAL, [0.04, 0.022], 0.13, [0, 0.215, 0.01]),
    // The end you look into comes towards you.
    rod(cream, 0.045, [0, 0.33, 0.02], [0, 0.41, -0.06], { sides: 10 }),
    rod(DARK, 0.034, [0, 0.4, -0.05], [0, 0.45, -0.1], { sides: 10 }),
    ...[-1, 1].map((side) => tube(METAL, 0.036, 0.03, [side * 0.065, 0.12, 0.14], { turn: [0, 0, Math.PI / 2] })),
  ];
}

const TUBES = [-0.12, -0.06, 0, 0.06, 0.12];

function liquids(): Part[] {
  const colors = Object.values(LIQUIDS);
  return [
    turned(LIQUIDS.green, [[0.001, 0.155], [0.09, 0.175], [0.123, 0.24], [0.115, 0.285], [0.001, 0.285]], [FLASK[0], 0, FLASK[2]]),
    turned(LIQUIDS.blue, [[0.095, 0.01], [0.06, 0.1], [0.001, 0.1]], [-0.24, 0, -0.18]),
    turned(LIQUIDS.pink, [[0.095, 0.01], [0.068, 0.08], [0.001, 0.08]], [0.28, 0, 0.27]),
    tube(LIQUIDS.orange, 0.056, 0.09, [-0.22, 0.05, 0.24]),
    tube(LIQUIDS.violet, 0.05, 0.12, [0.26, 0.065, -0.3]),
    ...TUBES.map((x, index) => tube(colors[index]!, 0.014, 0.1, [0.98 + x, 0.08, 0.2], { sides: 6 })),
    tube("#ffb52e", [0.004, 0.02], 0.05, [FLASK[0], 0.13, FLASK[2]], { sides: 6 }),
  ];
}

function flasks(): Part[] {
  const clear = "#cfe6ee";
  const cone = (at: Triple) => turned(clear, [[0.105, 0], [0.105, 0.012], [0.028, 0.16], [0.028, 0.22], [0.038, 0.225]], at);
  return [
    turned(clear, [[0.001, 0.145], [0.1, 0.17], [0.135, 0.24], [0.1, 0.32], [0.035, 0.36], [0.035, 0.43], [0.048, FLASK_MOUTH]], [FLASK[0], 0, FLASK[2]]),
    cone([-0.24, 0, -0.18]),
    cone([0.28, 0, 0.27]),
    tube(clear, 0.066, 0.15, [-0.22, 0.075, 0.24]),
    tube(clear, 0.06, 0.18, [0.26, 0.09, -0.3]),
    ...TUBES.map((x) => tube(clear, 0.019, 0.17, [0.98 + x, 0.11, 0.2], { sides: 8 })),
  ];
}

const CRADLE = { height: 0.26, string: 0.18, ball: 0.026, balls: 5 };

function cradleFrame(at: Triple): Part[] {
  const { height, string, ball: radius, balls } = CRADLE;
  const [side, back] = [0.15, 0.07];
  const inside = Array.from({ length: balls - 2 }, (_, index) => (index - (balls - 3) / 2) * radius * 2);
  return placed([
    box(DARK, [0.34, 0.025, 0.18], [0, 0.0125, 0]),
    ...[-side, side].flatMap((x) => [-back, back].map((z) => rod(GREY, 0.008, [x, 0, z], [x, height, z], { sides: 5 }))),
    ...[-back, back].map((z) => rod(GREY, 0.008, [-side, height, z], [side, height, z], { sides: 5 })),
    ...inside.flatMap((x) => [ball("#c6ced6", radius, [x, height - string, 0], { sides: 10 }), ...stringsAt(x, height)]),
  ], at);
}

const stringsAt = (x: number, top: number): Part[] => [-0.07, 0.07].map((z) => rod("#c6ced6", 0.0025, [x, top, z], [x, top - CRADLE.string, 0], { sides: 3 }));

const cradleBall = once(() => merged([ball("#c6ced6", CRADLE.ball, [0, -CRADLE.string, 0], { sides: 10 }), ...stringsAt(0, 0)]));
const place = new Matrix4();

/** The balls that swing on and on, first the one on the left and then the one on the right. */
class Cradle {
  readonly object = new InstancedMesh(cradleBall(), PAINTED_COPIES, 2);
  #time = between(0, 6);

  constructor([x, y, z]: Triple) {
    this.object.position.set(x, y + CRADLE.height, z);
    this.object.castShadow = true;
    this.object.frustumCulled = false;
  }

  update(seconds: number): void {
    this.#time += seconds;
    const angle = Math.sin(this.#time * 5) * 0.75;
    const aside = CRADLE.ball * (CRADLE.balls - 1);
    this.object.setMatrixAt(0, place.makeRotationZ(Math.min(0, angle)).setPosition(-aside, 0, 0));
    this.object.setMatrixAt(1, place.makeRotationZ(Math.max(0, angle)).setPosition(aside, 0, 0));
    this.object.instanceMatrix.needsUpdate = true;
  }
}

const MAINFRAME = { width: 1.8, depth: 0.6, height: 1.9 };
const FRONT = MAINFRAME.depth / 2;
const REELS: readonly Triple[] = [[-0.6, 1.46, FRONT - 0.026], [0.6, 1.46, FRONT - 0.026]];
const LIGHT = { across: 11, rows: 8, gapX: 0.045, gapY: 0.062, top: 1.72 };
const LIGHT_COLORS = ["#ffb03a", "#5fe08a", "#ff5a4a", "#6fc3f0", "#ffb03a"].map((color) => new Color(color));
const OFF = new Color("#2b3138");
/** Seconds until some of the lights change. */
const BLINKS = { idle: 0.45, busy: 0.07 };

function buildMainframe(): Prop {
  const reels = new InstancedMesh(merged(reel()), PAINTED_COPIES, REELS.length);
  const lights = new InstancedMesh(merged([box("#ffffff", [0.03, 0.036, 0.012], [0, 0, 0])]), BRIGHT, LIGHT.across * LIGHT.rows);
  for (let index = 0; index < lights.count; index++) {
    const [column, row] = [index % LIGHT.across, Math.floor(index / LIGHT.across)];
    lights.setMatrixAt(index, place.makeTranslation((column - (LIGHT.across - 1) / 2) * LIGHT.gapX, LIGHT.top - row * LIGHT.gapY, FRONT - 0.03));
    lights.setColorAt(index, anyLight());
  }
  let [turned, sinceBlink] = [0, 0];
  const turnReels = () => {
    for (let index = 0; index < REELS.length; index++) {
      const [x, y, z] = REELS[index]!;
      reels.setMatrixAt(index, place.makeRotationZ(-turned * (1 + index * 0.3)).setPosition(x, y, z));
    }
    reels.instanceMatrix.needsUpdate = true;
  };
  turnReels();
  return {
    object: new Group().add(solid(merged(mainframe())), reels, lights, glowing(merged(terminal()))),
    update(seconds, doing) {
      const isBusy = isInUse(doing);
      sinceBlink += seconds;
      if (sinceBlink > (isBusy ? BLINKS.busy : BLINKS.idle)) {
        sinceBlink = 0;
        for (let left = 6; left > 0; left--) lights.setColorAt(Math.floor(Math.random() * lights.count), anyLight());
        lights.instanceColor!.needsUpdate = true;
      }
      if (!isBusy) return;
      turned += seconds * 4;
      turnReels();
    },
  };
}

const anyLight = (): Color => (Math.random() < 0.45 ? OFF : LIGHT_COLORS[Math.floor(Math.random() * LIGHT_COLORS.length)]!);

function mainframe(): Part[] {
  const { width, height } = MAINFRAME;
  const [body, panel] = ["#3f6272", "#d8d2c2"];
  const cabinet = (x: number): Part[] => [
    box(body, [0.59, height - 0.1, 0.54], [x, height / 2 + 0.05, -0.03]),
    box(DARK, [0.57, 0.1, 0.48], [x, 0.05, -0.03]),
    box(panel, [0.52, 0.62, 0.02], [x, 0.44, FRONT - 0.055]),
    ...[0.24, 0.3, 0.36].map((y) => box(METAL, [0.4, 0.02, 0.01], [x, y, FRONT - 0.042])),
    box(METAL, [0.16, 0.025, 0.02], [x, 0.66, FRONT - 0.04]),
  ];
  const reelDoor = (x: number): Part[] => [box("#1b2026", [0.52, 0.66, 0.02], [x, 1.46, FRONT - 0.05]), box(panel, [0.52, 0.2, 0.02], [x, 0.94, FRONT - 0.05]), ...[-0.15, -0.05, 0.05].map((aside) => box("#b8322a", [0.06, 0.05, 0.02], [x + aside, 0.94, FRONT - 0.035]))];
  return [
    ...[-0.6, 0, 0.6].flatMap(cabinet),
    ...reelDoor(-0.6),
    ...reelDoor(0.6),
    box("#1b2026", [0.52, 0.56, 0.02], [0, 1.5, FRONT - 0.05]),
    box("#1b2026", [0.4, 0.24, 0.02], [0, 1.06, FRONT - 0.05]),
    // A shelf with keys to type on.
    box(panel, [1.2, 0.03, 0.12], [0, 0.82, FRONT - 0.06]),
    ...[-0.35, 0, 0.35].flatMap((x) => [0, 1].map((row) => box(row ? "#b9b2a0" : METAL, [0.28, 0.012, 0.03], [x, 0.84, FRONT - 0.08 + row * 0.045]))),
    // What you see from above: air holes, and what people put there.
    box("#355462", [width - 0.04, 0.02, 0.5], [0, height + 0.005, -0.03]),
    ...Array.from({ length: 9 }, (_, index) => box(DARK, [0.34, 0.012, 0.02], [-0.6, height + 0.014, -0.2 + index * 0.042])),
    tube("#b0633f", [0.07, 0.05], 0.1, [0.6, height + 0.06, -0.05]),
    ball("#4f8a4f", [0.05, 0.1, 0.05], [0.6, height + 0.18, -0.05], { sides: 8 }),
    ball("#4f8a4f", [0.025, 0.045, 0.025], [0.66, height + 0.2, -0.05], { sides: 6 }),
    ball("#f066a8", 0.022, [0.6, height + 0.285, -0.05], { sides: 6 }),
    box("#e2dac6", [0.26, 0.05, 0.2], [0.02, height + 0.04, -0.02], { turn: [0, 0.3, 0] }),
    box("#e2dac6", [0.26, 0.05, 0.2], [0.03, height + 0.09, -0.02], { turn: [0, 0.1, 0] }),
  ];
}

function reel(): Part[] {
  const flat = { turn: [Math.PI / 2, 0, 0] as Triple };
  return [
    tube("#c6ced6", 0.225, 0.03, [0, 0, 0], { ...flat, sides: 24 }),
    tube("#6b4a30", 0.19, 0.032, [0, 0, 0], { ...flat, sides: 24 }),
    tube("#c6ced6", 0.09, 0.04, [0, 0, 0], { ...flat, sides: 16 }),
    ...[0, 1, 2].map((spoke) => box("#c6ced6", [0.4, 0.05, 0.036], [0, 0, 0], { turn: [0, 0, (spoke * Math.PI) / 3] })),
    tube("#b8322a", 0.04, 0.05, [0, 0, 0], flat),
  ];
}

const terminal = (): Part[] => [
  box("#2f9e63", [0.36, 0.2, 0.01], [0, 1.06, FRONT - 0.036]),
  ...[0.13, 0.22, 0.09, 0.18].map((wide, line) => box("#b7f5c9", [wide, 0.016, 0.004], [-0.15 + wide / 2, 1.125 - line * 0.04, FRONT - 0.029])),
];
