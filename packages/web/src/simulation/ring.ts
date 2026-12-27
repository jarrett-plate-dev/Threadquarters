/** The boxing ring, and everybody's place at it. It comes where the meeting table is, so it always fits. */
import { seatAt, standingAt } from "./desk.ts";
import { EAST, WEST } from "./floorPlan.ts";
import type { Block, Spot } from "./geometry.ts";

export const RING = { width: 4.4, depth: 3.2, height: 0.34 };
/** In seconds after you called for it. The table has to be gone by then. */
export const RING_LANDS = 1.1;

export interface Ring {
  /** The middle. */
  at: Spot;
  /** Where the two climb in, the red corner first. */
  steps: [Spot, Spot];
  /** For everybody who comes to watch, the best places first. */
  places: Spot[];
  /** Yours. */
  yours: Spot;
}

export function ringAt(at: Spot): Ring {
  const [side, front] = [RING.width / 2, RING.depth / 2];
  return {
    at,
    steps: [seatAt(at, -side - 0.45, 0, EAST), seatAt(at, side + 0.45, 0, WEST)],
    places: [
      ...[-0.6, 0.6, -1.7, 1.7].map((x) => standingAt(at, x, -front - 0.5)),
      ...[-0.9, 0.9].flatMap((z) => [standingAt(at, -side - 0.8, z), standingAt(at, side + 0.8, z)]),
      ...[1.2, 0.2, 2.1].map((x) => standingAt(at, x, front + 0.6)),
      ...[-1.6, 1.6].flatMap((z) => [standingAt(at, -side - 1.5, z), standingAt(at, side + 1.5, z)]),
    ],
    yours: standingAt(at, -1.5, front + 0.6),
  };
}

export const floorOfRing = ({ at }: Ring): Block => ({ ...at, width: RING.width, depth: RING.depth });
