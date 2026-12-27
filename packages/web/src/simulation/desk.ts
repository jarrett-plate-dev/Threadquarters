/** A desk and everybody's place at it. */
import { EAST, FARTHEST_FRONT, NORTH, ROOM, SOUTH, WEST } from "./floorPlan.ts";
import { clamp, facingFrom, placedAt, type Point, type Spot } from "./geometry.ts";

export const TABLE = { width: 2.8, depth: 1.2, height: 0.74 };
/** Close enough for hands to reach the table. */
export const CHAIR_GAP = 0.27;
/** From the walls, for people who stand around. */
const ELBOW_ROOM = 0.4;

export interface Desk {
  /** The middle of the table. */
  at: Spot;
  leadSeat: Spot;
  /** In the order they fill up. */
  helperSeats: Spot[];
  /** For more helpers than there are chairs. */
  standing: Spot[];
  /** Where a helper stands to report to the lead. */
  reporting: Spot;
}

/** From a drawing in which `at` is the middle and faces the camera, to a chair in the room. */
export const seatAt = (at: Spot, x: number, z: number, facing: number): Spot => ({ ...placedAt(at, { x, z }), facing: at.facing + facing });

/** The same for somebody who stands and looks at something. Never closer to a wall than their elbows allow. */
export function standingAt(at: Spot, x: number, z: number, lookAt: Point = at): Spot {
  const point = placedAt(at, { x, z });
  const spot = { x: clamp(point.x, ROOM.minX + ELBOW_ROOM, ROOM.maxX - ELBOW_ROOM), z: clamp(point.z, ROOM.minZ + ELBOW_ROOM, FARTHEST_FRONT - ELBOW_ROOM) };
  return { ...spot, facing: facingFrom(spot, lookAt) };
}

/** The lead sits behind it, facing the camera. */
export function deskAt(at: Spot): Desk {
  const back = -TABLE.depth / 2 - CHAIR_GAP;
  const front = TABLE.depth / 2 + CHAIR_GAP;
  const side = TABLE.width / 2 + CHAIR_GAP;
  const leadSeat = seatAt(at, 0, back, SOUTH);
  return {
    at,
    leadSeat,
    helperSeats: [
      seatAt(at, -0.55, front, NORTH), seatAt(at, 0.55, front, NORTH),
      seatAt(at, -side, 0, EAST), seatAt(at, side, 0, WEST),
      seatAt(at, -1.05, back, SOUTH), seatAt(at, 1.05, back, SOUTH),
    ],
    standing: [standingAt(at, -1.6, front - 0.1), standingAt(at, 1.6, front - 0.1), standingAt(at, -1.8, back + 0.2), standingAt(at, 1.8, back + 0.2)],
    reporting: standingAt(at, 0.62, back - 0.5, leadSeat),
  };
}
