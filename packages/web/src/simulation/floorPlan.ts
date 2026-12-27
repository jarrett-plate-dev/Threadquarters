/**
 * What is built in and stays where it is: walls, doors, windows, the board, the cabinet and the
 * logbook. The furniture is in furniture.ts. The simulation walks around all of it and the view
 * draws it, both from here, so what you see is what you bump into.
 */
import { HALVES, type GoodId, type Half } from "@office/core";
import { blockBetween, facingFrom, type Block, type Point, type Rect, type Spot } from "./geometry.ts";

/** As it was built. Towards the camera there is no wall, so on that side it can grow. */
export const ROOM: Rect = { minX: -17, maxX: 17, minZ: -6, maxZ: 18 };
/** What you can buy to make it larger, one behind the other, and how far the floor goes then. */
const EXTENSIONS: { good: GoodId; to: number }[] = [
  { good: "break-room", to: 26 },
  { good: "garden", to: 34 },
];
/** Where the garden starts. */
export const GARDEN_FROM = 26;
export const FARTHEST_FRONT = 34;
export const frontWith = (owned: readonly GoodId[]): number => EXTENSIONS.reduce((front, { good, to }) => (owned.includes(good) ? to : front), ROOM.maxZ);
export const WALL_HEIGHT = 3;
export const WALL_THICKNESS = 0.2;

/** Ways to face. */
export const NORTH = Math.PI;
export const EAST = Math.PI / 2;
export const SOUTH = 0;
export const WEST = -Math.PI / 2;

/** In the back wall. */
export interface Doorway {
  x: number;
  width: number;
  height: number;
}
/** Each team comes and goes through its own. */
export const DOORS: Record<Half, Doorway> = {
  left: { x: -14.6, width: 1.2, height: 2.2 },
  right: { x: 14.6, width: 1.2, height: 2.2 },
};
const corridorBehind = ({ x }: Doorway): Spot => ({ x, z: ROOM.minZ - 1.3, facing: SOUTH });
/** Behind the doors, where people come from. */
export const CORRIDORS: Record<Half, Spot> = { left: corridorBehind(DOORS.left), right: corridorBehind(DOORS.right) };
/** Where people can be: the room and those corridors. */
export const walkableUpTo = (front: number): Rect => ({ ...ROOM, minZ: ROOM.minZ - 1.6, maxZ: front });

export const WINDOWS: { x: number; width: number }[] = [
  { x: -10.6, width: 2.8 },
  { x: -4.6, width: 2.8 },
  { x: 7.3, width: 2.8 },
];
export const WINDOW = { height: 1.5, bottom: 0.95 };

/** On the back wall. */
export const WHITEBOARD = { x: 0, width: 4.4, height: 2, bottom: 0.62, z: ROOM.minZ + 0.06 };

export const CABINETS = { x: 3.9, z: ROOM.minZ + 0.34, count: 3, width: 0.5, depth: 0.6, height: 1.3 };
export const LECTERN: Point = { x: -6.9, z: ROOM.minZ + 0.45 };
/** On the wall above the cabinets. */
export const CLOCK = { x: CABINETS.x, y: 2.25, radius: 0.42 };

export type StationId = "board" | "cabinet" | "logbook";

/** Where you stand to use something. */
export const STATIONS: Record<StationId, Point> = {
  board: { x: 0, z: ROOM.minZ + 1.1 },
  cabinet: { x: CABINETS.x, z: ROOM.minZ + 1.3 },
  logbook: { x: LECTERN.x, z: ROOM.minZ + 1.3 },
};
const inFrontOfDoor = ({ x }: Doorway): Point => ({ x, z: ROOM.minZ + 0.9 });
/** A door is locked until there is a team to come through it. Here you stand to change that. */
export const AT_DOORS: Record<Half, Point> = { left: inFrontOfDoor(DOORS.left), right: inFrontOfDoor(DOORS.right) };

/** Beside the board, next to the "Needs you" column, so nobody blocks your view of it. */
export const POSTING_SPOTS: Spot[] = [
  { x: -2.65, z: -5.3 },
  { x: -2.75, z: -4.6 },
  { x: -3.3, z: -5.0 },
].map((spot) => ({ ...spot, facing: facingFrom(spot, { x: -1.8, z: ROOM.minZ }) }));

/** In front of the outer columns, so the middle one stays free for you. */
export const FILING_SPOTS: Spot[] = [-1, 1].map((side) => ({ x: CABINETS.x + side * CABINETS.width, z: ROOM.minZ + 1.5, facing: NORTH }));

const OUTSIDE = 3;
/** From the outside of the left wall to the outside of the right one, with an opening at each door. */
const BACK_WALL: Block[] = [ROOM.minX - 1, ...HALVES.map((half) => DOORS[half].x + DOORS[half].width / 2)].map((from, index) => {
  const next = HALVES[index];
  return blockBetween(from, next ? DOORS[next].x - DOORS[next].width / 2 : ROOM.maxX + 1, ROOM.minZ - OUTSIDE, ROOM.minZ);
});

/** Walls, cabinet and logbook, in an office with its front there. */
export const builtInUpTo = (front: number): Block[] => [
  ...BACK_WALL,
  blockBetween(ROOM.minX - 1, ROOM.minX, ROOM.minZ, front + 1),
  blockBetween(ROOM.maxX, ROOM.maxX + 1, ROOM.minZ, front + 1),
  blockBetween(ROOM.minX, ROOM.maxX, front, front + 1),
  { ...CABINETS, facing: SOUTH, width: CABINETS.count * CABINETS.width },
  { ...LECTERN, facing: SOUTH, width: 0.6, depth: 0.5 },
];

/** Agents come and go through these. You stay. */
export const DOORWAYS: Block[] = HALVES.map((half) => blockBetween(DOORS[half].x - 1, DOORS[half].x + 1, ROOM.minZ - OUTSIDE, ROOM.minZ));

const inFrontOf = (x: number, width: number, depth: number): Block => blockBetween(x - width / 2, x + width / 2, ROOM.minZ, ROOM.minZ + depth);

/** No furniture here, or nobody could get in, out, or at the board. */
export const KEEP_CLEAR: Block[] = [
  ...HALVES.map((half) => inFrontOf(DOORS[half].x, DOORS[half].width, 1.3)),
  inFrontOf(WHITEBOARD.x, WHITEBOARD.width, 1.5),
  inFrontOf(CABINETS.x, CABINETS.count * CABINETS.width, 1.9),
  inFrontOf(LECTERN.x, 0.6, 1.5),
];
