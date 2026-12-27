import { clamp, distance, type Point } from "./geometry.ts";
import type { Place } from "./seating.ts";

/** This far from the middle you step onto it, or off again. */
const STEP_UP = 0.8;
export const BOUNCE = { metres: 1.1, perSecond: 0.75 };

/** How high somebody's feet are on top of a bed, a treadmill or a trampoline, after so many seconds there. */
export function heightOn({ spot, lift = 0, bounces }: Pick<Place, "spot" | "lift" | "bounces">, position: Point, seconds: number): number {
  const on = 1 - clamp(distance(position, spot) / STEP_UP, 0, 1);
  return on * lift + (bounces && on === 1 ? BOUNCE.metres * Math.abs(Math.sin(Math.PI * BOUNCE.perSecond * seconds)) : 0);
}
