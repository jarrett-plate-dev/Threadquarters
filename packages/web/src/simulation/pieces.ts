/** Every piece of furniture there is: what it is, where it always stood, what it brings along, and what somebody can do there. */
import { HALVES, type GoodId, type Half, type WorkKind } from "@office/core";
import { CHAIR_GAP, TABLE, deskAt, seatAt } from "./desk.ts";
import { EAST, NORTH, SOUTH, WEST } from "./floorPlan.ts";
import type { Spot } from "./geometry.ts";
import { MEETING_TABLE, meetingTableAt } from "./meetingTable.ts";
import type { Pose } from "./pose.ts";

/** What somebody comes to a piece for: one of the kinds of work, a nap, to sit back, or the fun of it. */
export type Purpose = WorkKind | "sleep" | "rest" | "fun";

/** A place at a piece, drawn as if the piece faces the camera from the middle of the floor. */
export interface Use {
  for: Purpose;
  at: Spot;
  /** One after another, over and over. */
  poses: readonly Pose[];
  seated?: true;
  /** How far above the floor, for on a bed or a treadmill. */
  lift?: number;
  /** Up and down, all the time. */
  bounces?: true;
}

export interface Piece {
  /** After "Move the …". */
  name: string;
  /** Its name in furniture.glb. Null when it is made in code. */
  model: string | null;
  /** Where it always stood. */
  at: Spot;
  /** Across, and the way it faces. */
  size: [width: number, depth: number];
  /** These come along with it. */
  chairs?: (at: Spot) => Spot[];
  uses?: readonly Use[];
  /** You can walk over it, and other things can stand on it. */
  isFlat?: true;
  /** Only there once you bought this. */
  good?: GoodId;
}

/** Six for each team, those by the middle first. The right half mirrors the left. */
const DESK_SPOTS: { half: Half; at: Spot }[] = HALVES.flatMap((half) =>
  [9.2, 14.4].flatMap((aside) => [-1.8, 2, 5.8].map((z) => ({ half, at: { x: half === "left" ? -aside : aside, z, facing: SOUTH } }))),
);
const deskChairs = (at: Spot): Spot[] => {
  const { leadSeat, helperSeats } = deskAt(at);
  return [leadSeat, ...helperSeats];
};
const meetingChairs = (at: Spot): Spot[] => {
  const { head, seats } = meetingTableAt(at);
  return [head, ...seats];
};
const chairsOf = (uses: readonly Use[]) => (at: Spot): Spot[] => uses.map((use) => seatAt(at, use.at.x, use.at.z, use.at.facing));

const at = (x: number, z: number, facing = SOUTH): Spot => ({ x, z, facing });
/** From `named`: several of a kind are called "plant-1", "plant-2" and so on. */
const named = (id: string, spots: Spot[], piece: Omit<Piece, "at">): [string, Piece][] => spots.map((spot, index) => [`${id}-${index + 1}`, { ...piece, at: spot }]);

/** From the middle of a piece this deep to whoever stands and works at it. */
const beside = (depth: number): number => depth / 2 + 0.4;

const STUDY = { width: 1.5, depth: 0.8 };
const studySeats: readonly Use[] = [
  { for: "research", at: at(0, -STUDY.depth / 2 - CHAIR_GAP, SOUTH), poses: ["study"], seated: true },
  { for: "research", at: at(0, STUDY.depth / 2 + CHAIR_GAP, NORTH), poses: ["study"], seated: true },
];
const LIBRARY: [string, Piece][] = [
  ...named("bookcase", [at(-14.2, 10.9), at(-11.6, 10.9), at(-9, 10.9), at(-16.75, 14.2, EAST)], {
    name: "bookcase", model: null, size: [2, 0.4],
    uses: [-0.5, 0.5].map((x): Use => ({ for: "research", at: at(x, beside(0.4), NORTH), poses: ["browse"] })),
  }),
  ...named("study-desk", [at(-13.4, 13.6), at(-9.4, 13.6), at(-13.4, 16.1), at(-9.4, 16.1)], {
    name: "study desk", model: null, size: [STUDY.width, STUDY.depth], uses: studySeats, chairs: chairsOf(studySeats),
  }),
];

const BENCH = { width: 2.2, depth: 0.9 };
const atBench = (behind: readonly Pose[], inFront: readonly Pose[]): Use[] => [
  { for: "build", at: at(-0.5, -beside(BENCH.depth), SOUTH), poses: behind },
  { for: "build", at: at(0.5, beside(BENCH.depth), NORTH), poses: inFront },
];
const workbench = (spot: Spot, uses: Use[]): Piece => ({ name: "workbench", model: null, at: spot, size: [BENCH.width, BENCH.depth], uses });
const WORKSHOP: [string, Piece][] = [
  ["workbench-1", workbench(at(-4.2, 12.2), atBench(["forge", "forge", "saw"], ["saw"]))],
  ["workbench-2", workbench(at(4.2, 12.2), atBench(["weld"], ["forge", "operate"]))],
  ["workbench-3", workbench(at(-4.2, 15.6), atBench(["operate", "forge"], ["weld"]))],
  ["workbench-4", workbench(at(4.2, 15.6), atBench(["saw"], ["forge", "saw"]))],
  ["rocket", {
    name: "rocket", model: null, at: at(0, 13.6), size: [1.8, 1.8],
    uses: [
      { for: "build", at: at(-1.35, 0.2, EAST), poses: ["weld"] },
      { for: "build", at: at(1.35, 0.2, WEST), poses: ["forge", "weld"] },
      { for: "build", at: at(0, 1.35, NORTH), poses: ["operate", "weld"] },
    ],
  }],
];

const atLabBench: readonly Use[] = [
  { for: "test", at: at(-0.55, beside(BENCH.depth), NORTH), poses: ["mix", "mix", "peer"] },
  { for: "test", at: at(0.55, -beside(BENCH.depth), SOUTH), poses: ["peer", "mix"] },
];
const LAB: [string, Piece][] = [
  ...named("lab-bench", [at(9.2, 12.2), at(12.6, 12.2), at(9.2, 15.6)], { name: "lab bench", model: null, size: [2.4, BENCH.depth], uses: atLabBench }),
  ["test-chamber", {
    name: "test chamber", model: null, at: at(13.4, 15.2), size: [2, 2],
    uses: [-0.5, 0.5].map((x): Use => ({ for: "test", at: at(x, beside(2) + 0.05, NORTH), poses: ["operate"] })),
  }],
  ["mainframe", {
    name: "mainframe", model: null, at: at(16.6, 12.6, WEST), size: [1.8, 0.6],
    uses: [-0.45, 0.45].map((x): Use => ({ for: "test", at: at(x, beside(0.6), NORTH), poses: ["operate"] })),
  }],
];

const BED = { width: 1, depth: 2 };
/** On their back, with their head at the head of the bed. */
const lyingOn = (lift: number, x = 0): Use => ({ for: "sleep", at: at(x, 0), poses: ["lie"], lift });
const standingBefore = (depth: number, xs: number[], poses: readonly Pose[]): Use[] => xs.map((x): Use => ({ for: "fun", at: at(x, beside(depth), NORTH), poses }));

/** For between the work. Some of it was always there, the rest is for sale. */
const FOR_A_BREAK: [string, Piece][] = [
  ...named("bed", [at(-15.6, 9, EAST), at(15.6, 9, WEST)], { name: "bed", model: "bed", size: [BED.width, BED.depth], uses: [lyingOn(0.5)] }),
  ["water-cooler", { name: "water cooler", model: null, at: at(-12.6, -5.7), size: [0.4, 0.4], uses: standingBefore(0.5, [-0.35, 0.4], ["sip"]) }],
  ["punching-bag", {
    name: "punching bag", model: null, at: at(-6.1, 9.1, EAST), size: [0.6, 0.6],
    uses: [{ for: "fun", at: at(0, -0.78, SOUTH), poses: ["guard", "one-two", "one-two", "guard", "body-hook", "one-two", "uppercut"] }],
  }],
  ["tool-chest", { name: "chest of drawers", model: null, at: at(5.6, 9), size: [1.1, 0.5], uses: standingBefore(0.5, [0], ["file"]) }],

  ["bunk-bed", { name: "bunk bed", model: "bunk-bed", at: at(-12.9, 9, EAST), size: [BED.width, BED.depth], uses: [lyingOn(0.45), lyingOn(1.45)], good: "bunk-bed" }],
  ["aquarium", { name: "aquarium", model: null, at: at(-10.5, 8.9), size: [1.5, 0.5], uses: standingBefore(0.5, [-0.4, 0.4], ["stand"]), good: "aquarium" }],
  ["gym-mat", { name: "gym mat", model: null, at: at(-8.4, 9), size: [0.9, 1.9], isFlat: true, uses: [{ for: "fun", at: at(0, 0), poses: ["push-ups"] }], good: "gym-mat" }],
  ["dance-floor", {
    name: "dance floor", model: null, at: at(0, 9.1), size: [2.6, 2.6], isFlat: true, good: "dance-floor",
    uses: [[-0.7, -0.6], [0.7, 0.6], [0.7, -0.6], [-0.7, 0.6]].map(([x, z], index): Use => ({ for: "fun", at: at(x!, z!), poses: index % 2 === 0 ? ["dance", "shuffle"] : ["shuffle", "dance"], lift: 0.06 })),
  }],
  ["statue", { name: "statue", model: null, at: at(3, 9), size: [0.9, 0.9], uses: standingBefore(0.9, [0], ["salute"]), good: "statue" }],
  ["treadmill", { name: "treadmill", model: null, at: at(7.6, 9), size: [0.8, 1.7], uses: [{ for: "fun", at: at(0, -0.1), poses: ["run"], lift: 0.18 }], good: "treadmill" }],
  ["arcade", { name: "arcade cabinet", model: null, at: at(9.3, 8.9), size: [0.8, 0.8], uses: standingBefore(0.7, [0], ["operate"]), good: "arcade" }],
  ["snack-machine", { name: "snack machine", model: null, at: at(10.9, 8.9), size: [0.9, 0.8], uses: standingBefore(0.8, [0], ["operate", "sip"]), good: "snack-machine" }],
  ["golden-toilet", { name: "golden toilet", model: "golden-toilet", at: at(12.7, 9), size: [0.5, 0.7], uses: [{ for: "fun", at: at(0, 0.02), poses: ["sit"], seated: true }], good: "golden-toilet" }],
];

const loungeSeats: readonly Use[] = [-0.6, 0, 0.6].map((x): Use => ({ for: "rest", at: at(x, 0.15), poses: ["lean-back"], seated: true }));
const BREAK_ROOM: [string, Piece][] = [
  ["foosball", {
    name: "foosball table", model: null, at: at(-4, 22), size: [0.8, 1.5], good: "break-room",
    uses: [-1, 1].map((side): Use => ({ for: "fun", at: at(side * beside(0.8), 0, side < 0 ? EAST : WEST), poses: ["operate"] })),
  }],
  ["lounge-couch", { name: "couch", model: "couch", at: at(4.2, 20.8), size: [2.06, 0.96], uses: loungeSeats, good: "break-room" }],
  ["lounge-rug", { name: "rug", model: "rug", at: at(4.2, 22.2, EAST), size: [2.34, 3.4], isFlat: true, good: "break-room" }],
  ["lounge-lamp", { name: "lamp", model: "floor-lamp", at: at(5.7, 20.7), size: [0.3, 0.3], good: "break-room" }],
  ...named("lounge-plant", [at(-16.4, 25.3, 0.6), at(16.4, 25.3, 2)], { name: "tall plant", model: "plant-tall", size: [0.6, 0.6], good: "break-room" }),
];

const logs: readonly Use[] = [[-1.15, 0, EAST], [1.15, 0, WEST], [0, -1.15, SOUTH], [0, 1.15, NORTH]].map(([x, z, facing]): Use => ({ for: "fun", at: at(x!, z!, facing), poses: ["sit"], seated: true }));
const inTheTub: readonly Use[] = [[-0.62, 0.05, EAST], [0.62, 0.05, WEST], [0, -0.62, SOUTH]].map(([x, z, facing]): Use => ({ for: "rest", at: at(x!, z!, facing), poses: ["lean-back"], seated: true, lift: 0.08 }));
const GARDEN: [string, Piece][] = [
  ...named("tree", [at(-14.6, 28.4), at(14.4, 32.2, 1.8)], { name: "tree", model: null, size: [0.6, 0.6], good: "garden" }),
  ["pond", { name: "pond", model: null, at: at(-10.4, 30.8), size: [3.2, 2.2], good: "garden" }],
  ["garden-bench", {
    name: "bench", model: null, at: at(-10.4, 28.4), size: [1.6, 0.6], good: "garden",
    uses: [-0.4, 0.4].map((x): Use => ({ for: "rest", at: at(x, 0.05), poses: ["lean-back"], seated: true })),
  }],
  ["campfire", { name: "campfire", model: null, at: at(0, 30), size: [0.9, 0.9], uses: logs, chairs: chairsOf(logs), good: "campfire" }],
  ["sunbeds", { name: "sunbeds", model: null, at: at(5.6, 30), size: [2.2, 2], uses: [lyingOn(0.36, -0.58), lyingOn(0.36, 0.58)], good: "sunbeds" }],
  ["trampoline", { name: "trampoline", model: null, at: at(10, 30), size: [2.4, 2.4], uses: [{ for: "fun", at: at(0, 0.55), poses: ["cheer"], lift: 0.5, bounces: true }], good: "trampoline" }],
  ["hot-tub", { name: "hot tub", model: null, at: at(-5, 30), size: [2.3, 2.3], uses: inTheTub, good: "hot-tub" }],
];

export const PIECES: Readonly<Record<string, Piece>> = {
  ...Object.fromEntries(named("desk", DESK_SPOTS.map((desk) => desk.at), { name: "desk", model: null, size: [TABLE.width, TABLE.depth], chairs: deskChairs })),
  "meeting-table": { name: "meeting table", model: null, at: at(0, 0.5), size: [MEETING_TABLE.width, MEETING_TABLE.depth], chairs: meetingChairs },
  couch: { name: "couch", model: "couch", at: at(0, 4.1), size: [2.06, 0.96] },
  rug: { name: "rug", model: "rug", at: at(0, 5.5, EAST), size: [2.34, 3.4], isFlat: true },
  "coffee-table": { name: "coffee table", model: "coffee-table", at: at(0, 5.7), size: [0.82, 0.82] },
  "floor-lamp": { name: "lamp", model: "floor-lamp", at: at(1.5, 4), size: [0.3, 0.3] },
  "fight-poster": { name: "poster", model: null, at: at(3.4, 4.3, -0.35), size: [0.8, 0.5] },
  radio: { name: "radio", model: null, at: at(-1.6, 4.1), size: [0.52, 0.34] },
  bookshelf: { name: "bookshelf", model: "bookshelf", at: at(16.75, -3.6, WEST), size: [1.08, 0.36] },
  fridge: { name: "fridge", model: "fridge", at: at(11.5, -5.55), size: [0.72, 0.72], uses: standingBefore(0.72, [0], ["sip"]) },
  sideboard: { name: "sideboard", model: "sideboard", at: at(-16.6, -4.05, EAST), size: [2.08, 0.66] },
  "for-sale": { name: "sign", model: null, at: at(0, 17.2), size: [1.3, 0.4] },
  ...Object.fromEntries([
    ...named("counter", [10.82, 10.26, 9.7].map((x) => at(x, -5.6)), { name: "counter", model: "counter", size: [0.56, 0.62] }),
    ...named("tall-plant", [at(-16.5, 7.5, 0.6), at(16.5, 7.5, 2), at(-4.6, 7.4, 1.4), at(4.6, 7.4, 2.6)], { name: "tall plant", model: "plant-tall", size: [0.6, 0.6] }),
    ...named("plant", [at(2.8, -5.55), at(-8.2, -5.55, 1), at(5.2, -5.55, 2.2)], { name: "plant", model: "plant-leafy", size: [0.5, 0.5] }),
    ...named("bin", [at(-6.7, 3.9, 0.4), at(6.7, 3.9, 1.2)], { name: "bin", model: "bin", size: [0.28, 0.2] }),
    ...LIBRARY, ...WORKSHOP, ...LAB, ...FOR_A_BREAK, ...BREAK_ROOM, ...GARDEN,
  ]),
};

export const DESK_COUNT = DESK_SPOTS.length;
export const deskId = (index: number): string => `desk-${index + 1}`;

/** Whose desk it is, wherever you put it. */
export const halfOfDesk = (index: number): Half => DESK_SPOTS[index]!.half;
