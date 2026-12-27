/** The big table in the middle, and everybody's place at it. */
import { CHAIR_GAP, seatAt, standingAt } from "./desk.ts";
import { EAST, NORTH, SOUTH, WEST } from "./floorPlan.ts";
import type { Spot } from "./geometry.ts";

export const MEETING_TABLE = { width: 6.4, depth: 1.9, height: 0.74 };

export interface MeetingTable {
  /** The middle of the table. */
  at: Spot;
  /** Yours. */
  head: Spot;
  /** In the order they fill up: every other one first, so there is room for everybody's name. */
  seats: Spot[];
  /** Behind the chairs, for when there are more people than those. */
  standing: Spot[];
}

export function meetingTableAt(at: Spot): MeetingTable {
  const back = -MEETING_TABLE.depth / 2 - CHAIR_GAP;
  const front = MEETING_TABLE.depth / 2 + CHAIR_GAP;
  const end = MEETING_TABLE.width / 2 + CHAIR_GAP;
  const along = [-1.5, 0.5, 2.5, -2.5, -0.5, 1.5];
  const between = [-2, -1, 0, 1, 2];
  return {
    at,
    head: seatAt(at, -end, 0, EAST),
    seats: [...along.flatMap((x) => [seatAt(at, x, back, SOUTH), seatAt(at, x, front, NORTH)]), seatAt(at, end, 0, WEST)],
    standing: [...between.map((x) => standingAt(at, x, back - 0.8)), standingAt(at, end + 0.3, -0.8), standingAt(at, end + 0.3, 0.8), ...between.map((x) => standingAt(at, x, front + 0.8))],
  };
}
