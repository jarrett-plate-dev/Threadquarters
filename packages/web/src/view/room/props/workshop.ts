import { Group, type BufferGeometry } from "three";
import { PIECES, type Use } from "../../../simulation/pieces.ts";
import { HotSpot } from "./hotSpot.ts";
import type { Prop, PropShop } from "./prop.ts";
import { buildRocket } from "./rocket.ts";
import { ball, box, hoop, merged, once, placed, rod, solid, tube, type Part, type Triple } from "../../shared/shapes.ts";

const PLANKS = ["#8a6540", "#7d5a38", "#92693f", "#825d3a"];
const DARK_WOOD = "#4a3423";
const PINE = "#c79a62";
const STEEL = "#8d949e";
const DARK_STEEL = "#3a3f47";
const RED = "#a8322b";
const YELLOW = "#d9a02f";

const BENCH = { width: 2.2, depth: 0.9, height: 0.9 };
/** From whoever stands at the bench to the middle of their work. */
const REACH = 0.52;
const ABOVE_BENCH = 0.13;

export const WORKSHOP: PropShop = { workbench: buildWorkbench, rocket: buildRocket };

/** In the order of workbench-1 to workbench-4, so everybody finds what they work on. */
const BENCHES: readonly (() => BufferGeometry)[] = [forWood, forEngines, forRobots, forBirdhouses].map((onTop) => once(() => merged([...bench(), ...placed(onTop(), [0, BENCH.height, 0])])));

function buildWorkbench(id: string): Prop {
  const which = Number(id.split("-").at(-1)) - 1;
  const hotSpots = (PIECES[id]!.uses ?? []).map((use) => new HotSpot(inFrontOf(use), ABOVE_BENCH));
  return {
    object: new Group().add(solid(BENCHES[which]!()), ...hotSpots.map(({ object }) => object)),
    update: (seconds, doing) => hotSpots.forEach((hotSpot, place) => hotSpot.update(seconds, doing[place] ?? null)),
  };
}

const inFrontOf = ({ at }: Use): Triple => [at.x + Math.sin(at.facing) * REACH, BENCH.height + ABOVE_BENCH, at.z + Math.cos(at.facing) * REACH];

function bench(): Part[] {
  const { width, depth, height } = BENCH;
  const plank = depth / PLANKS.length;
  const [x, z] = [width / 2 - 0.12, depth / 2 - 0.1];
  return [
    ...PLANKS.map((color, index) => box(color, [width, 0.08, plank - 0.008], [0, height - 0.04, -depth / 2 + plank * (index + 0.5)])),
    box(DARK_WOOD, [width - 0.1, 0.1, depth - 0.1], [0, height - 0.12, 0]),
    ...[-x, x].flatMap((x) => [-z, z].map((z) => box(DARK_WOOD, [0.12, height - 0.08, 0.12], [x, (height - 0.08) / 2, z]))),
    box(PLANKS[1]!, [width - 0.2, 0.04, depth - 0.2], [0, 0.22, 0]),
    box("#5d6b52", [0.5, 0.3, 0.4], [-0.6, 0.39, 0.1]),
    box(PINE, [0.42, 0.2, 0.36], [0.1, 0.34, 0.12]),
    tube("#3f6d8c", 0.09, 0.2, [0.55, 0.34, 0.2]),
    tube(RED, 0.09, 0.2, [0.76, 0.34, 0.16]),
    tube("#d8d2c2", 0.092, 0.02, [0.55, 0.45, 0.2]),
  ];
}

/** From here on, 0 is the top of the bench. */
function forWood(): Part[] {
  return [
    // The anvil, with a horseshoe that is still hot.
    tube(DARK_WOOD, 0.15, 0.03, [-0.5, 0.015, -0.24]),
    box(DARK_STEEL, [0.2, 0.05, 0.16], [-0.5, 0.05, -0.24]),
    box(DARK_STEEL, [0.11, 0.06, 0.1], [-0.5, 0.1, -0.24]),
    box(STEEL, [0.32, 0.05, 0.14], [-0.5, 0.15, -0.24]),
    tube(STEEL, [0.005, 0.05], 0.16, [-0.73, 0.155, -0.24], { turn: [0, 0, Math.PI / 2], sides: 8 }),
    hoop("#ff7a2a", 0.05, 0.022, [-0.48, 0.18, -0.24], { sides: 8 }),
    ...plankWithCut([0.41, 0, 0.12]),
    ...vice([0.82, 0, 0.12]),
    ...toolbox([-0.72, 0, 0.2], 0.25),
    ...hammer([-0.14, 0, -0.2], 0.5),
    ...wrench([0.4, 0, -0.27], 1.2),
  ];
}

function forEngines(): Part[] {
  return [
    ...engine([-0.42, 0, -0.06]),
    ...blueprint([0.5, 0, 0.18], 0.12),
    tube(STEEL, 0.1, 0.05, [0.34, 0.03, -0.2]),
    hoop(DARK_STEEL, 0.1, 0.03, [0.34, 0.06, -0.2], { sides: 10 }),
    tube(YELLOW, 0.04, 0.08, [0.34, 0.06, -0.2]),
    ...toolbox([0.78, 0, -0.18], -0.2),
    ...wrench([0.12, 0, 0.1], 0.3),
    ...hammer([0.56, 0.01, 0.3], 1.3),
    ...bolts([0.08, 0, 0.32]),
  ];
}

function forRobots(): Part[] {
  const orange = "#d9772b";
  return [
    tube(DARK_STEEL, [0.13, 0.17], 0.08, [0.1, 0.04, -0.12]),
    tube(orange, 0.1, 0.12, [0.1, 0.13, -0.12]),
    rod(orange, 0.055, [0.1, 0.18, -0.12], [-0.12, 0.58, -0.08]),
    ball(DARK_STEEL, 0.085, [-0.12, 0.6, -0.08]),
    rod(orange, 0.045, [-0.12, 0.6, -0.08], [0.32, 0.72, 0.02]),
    ball(DARK_STEEL, 0.065, [0.32, 0.72, 0.02]),
    rod(STEEL, 0.03, [0.32, 0.72, 0.02], [0.4, 0.46, 0.08]),
    ...[-1, 1].map((side) => rod(DARK_STEEL, 0.014, [0.4 + side * 0.03, 0.47, 0.08], [0.41 + side * 0.06, 0.36, 0.09])),
    // The hand that it is making for itself.
    box(STEEL, [0.36, 0.03, 0.26], [0.52, 0.015, 0.16]),
    box(DARK_STEEL, [0.12, 0.05, 0.13], [0.5, 0.055, 0.17]),
    ...[-0.045, 0, 0.045].map((x) => rod("#b9c0c9", 0.014, [0.5 + x, 0.06, 0.12], [0.5 + x * 1.5, 0.07, 0.03])),
    ...controlBox([-0.56, 0, -0.18]),
    ...blueprint([-0.42, 0, 0.22], -0.15),
    ...wrench([0.86, 0, -0.1], 0.2),
    ...bolts([0.82, 0, -0.3]),
  ];
}

function forBirdhouses(): Part[] {
  return [
    ...plankWithCut([-0.5, 0, -0.16]),
    ...saw([-0.38, 0.13, -0.1]),
    ...birdhouse([0.12, 0, -0.1]),
    // The next one isn't further than its walls.
    box(PINE, [0.2, 0.02, 0.24], [0.52, 0.01, 0.16]),
    box("#b8874f", [0.02, 0.22, 0.22], [0.43, 0.13, 0.16]),
    box("#b8874f", [0.02, 0.22, 0.22], [0.61, 0.13, 0.16]),
    ...hammer([0.86, 0, 0.18], -0.3),
    tube("#4f8f8a", 0.05, 0.1, [0.8, 0.05, -0.24]),
    rod(DARK_WOOD, 0.008, [0.8, 0.08, -0.24], [0.88, 0.22, -0.28]),
    ...toolbox([-0.62, 0, 0.24], 0.1),
    ...bolts([0.2, 0, 0.3]),
  ];
}

function plankWithCut(at: Triple): Part[] {
  return placed([
    box(PINE, [0.52, 0.045, 0.2], [-0.12, 0.09, 0]),
    box(PINE, [0.2, 0.045, 0.2], [0.27, 0.083, 0], { turn: [0, 0, -0.07] }),
    box("#5a3b24", [0.02, 0.04, 0.13], [0.15, 0.09, 0.035]),
    ...[-0.3, 0.05].map((x) => box(DARK_WOOD, [0.06, 0.066, 0.26], [x, 0.033, 0])),
    // Sawdust.
    tube("#e3c48f", [0.02, 0.09], 0.02, [0.18, 0.01, 0.17]),
  ], at);
}

const saw = (at: Triple): Part[] => placed([box("#c3cad2", [0.012, 0.1, 0.42], [0, 0.03, 0.03], { turn: [-0.35, 0, 0] }), box(RED, [0.035, 0.12, 0.11], [0, 0.14, 0.27], { turn: [-0.35, 0, 0] })], at);

const vice = (at: Triple): Part[] =>
  placed([
    box("#2f5d86", [0.18, 0.06, 0.2], [0, 0.03, 0]),
    box("#2f5d86", [0.05, 0.13, 0.2], [-0.05, 0.12, 0]),
    box("#2f5d86", [0.05, 0.13, 0.2], [0.09, 0.12, 0]),
    box(STEEL, [0.03, 0.05, 0.2], [-0.012, 0.165, 0]),
    rod(STEEL, 0.014, [0.1, 0.1, 0], [0.21, 0.1, 0]),
    rod(STEEL, 0.01, [0.2, 0.02, 0.05], [0.2, 0.18, -0.05]),
  ], at);

const toolbox = (at: Triple, facing: number): Part[] =>
  placed([
    box(RED, [0.4, 0.15, 0.2], [0, 0.075, 0]),
    box("#7e2420", [0.4, 0.05, 0.2], [0, 0.175, 0]),
    box(STEEL, [0.05, 0.05, 0.012], [-0.1, 0.15, 0.102]),
    box(STEEL, [0.05, 0.05, 0.012], [0.1, 0.15, 0.102]),
    ...[-0.09, 0.09].map((x) => rod(DARK_STEEL, 0.012, [x, 0.19, 0], [x, 0.26, 0])),
    rod(DARK_STEEL, 0.016, [-0.11, 0.26, 0], [0.11, 0.26, 0]),
  ], at, facing);

const hammer = (at: Triple, facing: number): Part[] => placed([rod(PINE, 0.014, [0, 0.03, 0.16], [0, 0.03, -0.12]), box(DARK_STEEL, [0.15, 0.05, 0.05], [0, 0.03, -0.13])], at, facing);

const wrench = (at: Triple, facing: number): Part[] => placed([box(STEEL, [0.03, 0.014, 0.22], [0, 0.01, 0]), hoop(STEEL, 0.03, 0.02, [0, 0.012, -0.13], { sides: 6 }), hoop(STEEL, 0.024, 0.018, [0, 0.012, 0.13], { sides: 6 })], at, facing);

const bolts = (at: Triple): Part[] => placed([[0, 0], [0.06, 0.03], [-0.05, 0.05], [0.02, 0.08], [-0.07, -0.02]].map(([x, z]) => tube(STEEL, 0.016, 0.02, [x!, 0.01, z!], { sides: 6 })), at);

const blueprint = (at: Triple, facing: number): Part[] =>
  placed([
    box("#2c5a94", [0.5, 0.006, 0.34], [0, 0.004, 0]),
    ...[-0.13, 0.13].map((z) => box("#c9d9ec", [0.44, 0.002, 0.008], [0, 0.008, z])),
    ...[-0.21, 0.21].map((x) => box("#c9d9ec", [0.008, 0.002, 0.26], [x, 0.008, 0])),
    hoop("#c9d9ec", 0.07, 0.008, [-0.08, 0.008, 0], { sides: 14 }),
    box("#c9d9ec", [0.12, 0.002, 0.07], [0.1, 0.008, 0.03]),
    tube("#dfe7f0", 0.02, 0.34, [0.26, 0.02, 0], { turn: [Math.PI / 2, 0, 0], sides: 8 }),
  ], at, facing);

const controlBox = (at: Triple): Part[] =>
  placed([
    box(YELLOW, [0.26, 0.07, 0.2], [0, 0.035, 0]),
    box(DARK_STEEL, [0.22, 0.012, 0.16], [0, 0.074, 0]),
    ...["#d8433b", "#5fbf6a", "#4f8fd0"].map((color, index) => tube(color, 0.02, 0.02, [-0.07 + index * 0.055, 0.088, 0.04], { sides: 8 })),
    rod(DARK_STEEL, 0.008, [0.06, 0.08, -0.03], [0.08, 0.18, -0.05]),
    ball("#d8433b", 0.022, [0.08, 0.19, -0.05], { sides: 8 }),
    rod("#1f2125", 0.01, [0.1, 0.02, 0.05], [0.55, 0.012, 0.03]),
  ], at);

function engine(at: Triple): Part[] {
  const cylinders = [-0.17, 0, 0.17];
  return placed([
    box(DARK_WOOD, [0.62, 0.03, 0.4], [0, 0.015, 0]),
    box("#5b6470", [0.54, 0.18, 0.26], [0, 0.12, 0]),
    box(STEEL, [0.5, 0.04, 0.2], [0, 0.23, 0]),
    ...cylinders.flatMap((x) => [tube("#a7452f", 0.06, 0.1, [x, 0.29, 0]), tube(STEEL, 0.045, 0.03, [x, 0.35, 0])]),
    ...cylinders.map((x) => rod("#b98a4a", 0.022, [x, 0.16, 0.12], [x + 0.03, 0.1, 0.22])),
    rod("#b98a4a", 0.028, [-0.2, 0.1, 0.22], [0.3, 0.1, 0.22]),
    tube(DARK_STEEL, 0.12, 0.05, [0.31, 0.14, 0], { turn: [0, 0, Math.PI / 2], sides: 14 }),
    tube(YELLOW, 0.04, 0.06, [0.33, 0.14, 0], { turn: [0, 0, Math.PI / 2] }),
  ], at);
}

const birdhouse = (at: Triple): Part[] =>
  placed([
    box("#4f8f8a", [0.22, 0.22, 0.22], [0, 0.12, 0]),
    box(RED, [0.21, 0.02, 0.3], [-0.075, 0.275, 0], { turn: [0, 0, 0.75] }),
    box(RED, [0.21, 0.02, 0.3], [0.075, 0.275, 0], { turn: [0, 0, -0.75] }),
    box("#4f8f8a", [0.14, 0.14, 0.2], [0, 0.22, 0], { turn: [0, 0, Math.PI / 4] }),
    tube("#1d1410", 0.045, 0.01, [0, 0.16, 0.112], { turn: [Math.PI / 2, 0, 0] }),
    rod(PINE, 0.01, [0, 0.08, 0.1], [0, 0.08, 0.17]),
  ], at);
