import { CylinderGeometry, Group } from "three";
import { PIECES } from "../../../simulation/pieces.ts";
import { repeatableRandom } from "../../shared/canvasTexture.ts";
import { chairsAt } from "../chairs.ts";
import type { PropShop } from "./prop.ts";
import { ball, box, glowing, hoop, lump, merged, once, placed, pools, shining, solid, tube, type Part, type Triple } from "../../shared/shapes.ts";

const WOOD = "#6e4a30";
const DARK_WOOD = "#4a2f1e";
const METAL = "#1f2125";
const BRASS = "#c9a04e";
const PAPER = "#e2dac6";
const COVERS = ["#96392f", "#2f6167", "#c98f3d", "#41558a", "#62834a", "#d8cdb0", "#70425f", "#b05a2f", "#2b3947", "#bda43f"];

const CASE = { width: 2, depth: 0.4, height: 1.6, board: 0.04 };
/** Where the books stand. */
const SHELVES = [0.1, 0.47, 0.84, 1.21];
const DESK = { width: 1.5, depth: 0.8, height: 0.74 };

export const LIBRARY: PropShop = { bookcase: buildBookcase, "study-desk": buildStudyDesk };

const cases = [once(() => bookcase(5, globe([-0.62, CASE.height, 0]))), once(() => bookcase(11, pottedPlant([0.66, CASE.height, 0])))];
let casesMade = 0;

function buildBookcase() {
  return { object: solid(cases[casesMade++ % cases.length]!()) };
}

function bookcase(seed: number, onTop: Part[]) {
  const { width, depth, height, board } = CASE;
  const random = repeatableRandom(seed);
  const upright = (x: number) => box(WOOD, [board, height, depth], [x, height / 2, 0]);
  return merged([
    box(DARK_WOOD, [width - 0.02, height - 0.02, 0.03], [0, height / 2, -depth / 2 + 0.02]),
    upright(-width / 2 + board / 2), upright(0), upright(width / 2 - board / 2),
    box(WOOD, [width, board, depth], [0, height - board / 2, 0]),
    box(DARK_WOOD, [width, 0.08, depth - 0.04], [0, 0.04, 0]),
    ...SHELVES.flatMap((y) => [
      box(WOOD, [width - 0.02, board, depth - 0.02], [0, y - board / 2, 0]),
      ...[-width / 2 + board, board / 2].flatMap((from) => rowOfBooks(from, from + width / 2 - board * 1.5, y, random)),
    ]),
    ...stackOfBooks([onTop.length % 2 === 0 ? 0.55 : -0.4, height, 0.02], 3, random),
    ...onTop,
  ]);
}

/** From left to right until the shelf is full. Close to the front, or you wouldn't see them from above. */
function rowOfBooks(from: number, until: number, y: number, random: () => number): Part[] {
  const books: Part[] = [];
  for (let x = from + 0.01; x < until - 0.04; ) {
    if (random() < 0.07 && x < until - 0.27) {
      books.push(...stackOfBooks([x + 0.13, y, 0.06], 2 + Math.floor(random() * 3), random));
      x += 0.27;
      continue;
    }
    const [thickness, tall] = [0.032 + random() * 0.035, 0.2 + random() * 0.09];
    const leans = random() < 0.08 ? 0.14 : 0;
    books.push(box(coverFrom(random), [thickness, tall, 0.23], [x + thickness / 2 + leans * 0.12, y + tall / 2, 0.05 + random() * 0.03], { turn: [0, 0, leans] }));
    x += thickness + 0.004 + leans * 0.24;
  }
  return books;
}

function stackOfBooks([x, y, z]: Triple, count: number, random: () => number): Part[] {
  return Array.from({ length: count }, (_, index) =>
    box(coverFrom(random), [0.24 - index * 0.012, 0.04, 0.18], [x, y + 0.02 + index * 0.041, z], { turn: [0, (random() - 0.5) * 0.4, 0] }),
  );
}

const coverFrom = (random: () => number): string => COVERS[Math.floor(random() * COVERS.length)]!;

function globe(at: Triple): Part[] {
  const land = "#6f9a4d";
  return placed([
    tube(DARK_WOOD, [0.07, 0.1], 0.04, [0, 0.02, 0]),
    tube(BRASS, 0.012, 0.08, [0, 0.07, 0], { sides: 6 }),
    hoop(BRASS, 0.165, 0.016, [0, 0.25, 0], { turn: [Math.PI / 2, 0, 0.4] }),
    ball("#3b78a8", 0.145, [0, 0.25, 0], { sides: 16 }),
    lump(land, [0.07, 0.05, 0.06], [-0.05, 0.33, 0.07]),
    lump(land, [0.06, 0.08, 0.04], [0.05, 0.24, 0.115]),
    lump(land, [0.05, 0.05, 0.05], [0.09, 0.33, 0]),
    lump(land, [0.05, 0.05, 0.04], [-0.08, 0.2, 0.09]),
  ], at);
}

function pottedPlant(at: Triple): Part[] {
  const leaf = (index: number) => {
    const angle = index * 2.4;
    return lump(index % 2 ? "#4f7a45" : "#3c6339", [0.055, 0.15, 0.03], [Math.sin(angle) * 0.09, 0.25 + (index % 3) * 0.03, Math.cos(angle) * 0.09], { turn: [0.6, angle, 0] });
  };
  return placed([tube("#b0633f", [0.1, 0.075], 0.15, [0, 0.075, 0]), tube("#33261b", 0.085, 0.01, [0, 0.151, 0]), ...Array.from({ length: 7 }, (_, index) => leaf(index))], at);
}

const studyTable = once(() => merged([...table(), ...openBook([0, DESK.height, -0.24]), ...openBook([0, DESK.height, 0.24], Math.PI), ...clutter(), ...lampStand()]));
const lampShade = once(() => merged(shade()));
const lampLight = once(() => pools("#a8803f", 0.62, [0, DESK.height + 0.004, 0]));
const readers = (PIECES["study-desk-1"]!.uses ?? []).filter(({ seated }) => seated).map(({ at }) => at);

function buildStudyDesk() {
  return { object: new Group().add(solid(studyTable()), glowing(lampShade()), shining(lampLight()), chairsAt(readers)) };
}

function table(): Part[] {
  const { width, depth, height } = DESK;
  const [x, z] = [width / 2 - 0.08, depth / 2 - 0.08];
  return [
    box(WOOD, [width, 0.05, depth], [0, height - 0.025, 0]),
    box("#2f5141", [width - 0.16, 0.006, depth - 0.14], [0, height, 0]),
    box(DARK_WOOD, [width - 0.2, 0.09, depth - 0.2], [0, height - 0.09, 0]),
    ...[-x, x].flatMap((x) => [-z, z].map((z) => box(DARK_WOOD, [0.07, height - 0.05, 0.07], [x, (height - 0.05) / 2, z]))),
  ];
}

function openBook(at: Triple, facing = 0): Part[] {
  const page = (side: number) => [
    box(PAPER, [0.17, 0.022, 0.23], [side * 0.084, 0.02, 0], { turn: [0, 0, side * 0.09] }),
    ...[-0.07, -0.035, 0, 0.035, 0.07].map((z) => box("#8d8674", [0.11, 0.003, 0.009], [side * 0.084, 0.033, z], { turn: [0, 0, side * 0.09] })),
  ];
  return placed([box("#7a2f2a", [0.37, 0.012, 0.25], [0, 0.007, 0]), ...page(-1), ...page(1)], at, facing);
}

function clutter(): Part[] {
  const { height } = DESK;
  return [
    ...stackOfBooks([0.55, height, -0.08], 5, repeatableRandom(3)),
    box(PAPER, [0.2, 0.006, 0.28], [-0.52, height + 0.006, 0.1], { turn: [0, 0.3, 0] }),
    box(PAPER, [0.2, 0.006, 0.28], [-0.55, height + 0.012, 0.06], { turn: [0, -0.1, 0] }),
    box("#d9a33c", [0.012, 0.012, 0.17], [-0.5, height + 0.022, 0.08], { turn: [0, 0.7, 0] }),
    tube("#a8443a", 0.04, 0.09, [-0.56, height + 0.045, -0.24]),
    tube("#2a1a10", 0.033, 0.004, [-0.56, height + 0.09, -0.24]),
  ];
}

const LAMP_HEIGHT = DESK.height + 0.3;

function lampStand(): Part[] {
  return [
    tube(BRASS, [0.05, 0.08], 0.03, [0, DESK.height + 0.015, 0]),
    tube(BRASS, 0.012, 0.28, [0, DESK.height + 0.15, 0], { sides: 8 }),
    tube(BRASS, 0.016, 0.38, [0, LAMP_HEIGHT + 0.035, 0], { turn: [0, 0, Math.PI / 2], sides: 8 }),
    tube(METAL, 0.004, 0.09, [0.12, LAMP_HEIGHT - 0.05, 0.03], { sides: 5 }),
  ];
}

/** Half a tube of green glass, with the light coming out from under it. */
function shade(): Part[] {
  const strip = (color: string, radius: number, from: number, to: number): Part => ({
    color,
    shape: new CylinderGeometry(radius, radius, 0.34, 6, 1, false, from, to - from).rotateZ(Math.PI / 2).translate(0, LAMP_HEIGHT - 0.03, 0),
  });
  return [strip("#2f8a57", 0.095, 0, Math.PI), box("#ffe3a1", [0.33, 0.012, 0.18], [0, LAMP_HEIGHT - 0.034, 0]), box("#6fd09a", [0.3, 0.01, 0.03], [0, LAMP_HEIGHT + 0.065, 0.01])];
}
