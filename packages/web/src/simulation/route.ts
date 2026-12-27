import { distance, type Point } from "./geometry.ts";

/** Where you are after so many metres along these corners. Those you come past are taken off the list. */
export function followRoute(corners: Point[], from: Point, metres: number): Point {
  let position = from;
  let reach = metres;
  while (corners[0]) {
    const corner = corners[0];
    const left = distance(position, corner);
    if (left > reach) return { x: position.x + ((corner.x - position.x) / left) * reach, z: position.z + ((corner.z - position.z) / left) * reach };
    reach -= left;
    position = { x: corner.x, z: corner.z };
    corners.shift();
  }
  return position;
}
