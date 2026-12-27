/** The floor seen from above, in metres. +x is right, +z is towards the camera. */
export interface Point {
  x: number;
  z: number;
}

/** A place to be and a way to look. Facing is in radians: 0 looks towards the camera, π/2 to the right. */
export interface Spot extends Point {
  facing: number;
}

/** Something that takes up floor: `width` across, `depth` the way it faces. */
export interface Block extends Spot {
  width: number;
  depth: number;
}

export interface Rect {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export const distance = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.z - b.z);

export const facingFrom = (from: Point, to: Point): number => Math.atan2(to.x - from.x, to.z - from.z);

export const ahead = ({ x, z }: Point, facing: number, by: number): Point => ({ x: x + Math.sin(facing) * by, z: z + Math.cos(facing) * by });

export const clamp = (value: number, least: number, most: number): number => Math.min(most, Math.max(least, value));

export const blockBetween = (minX: number, maxX: number, minZ: number, maxZ: number): Block => ({
  x: (minX + maxX) / 2,
  z: (minZ + maxZ) / 2,
  facing: 0,
  width: maxX - minX,
  depth: maxZ - minZ,
});

/** From a drawing in which the spot is the middle and faces the camera, to the room. */
export function placedAt(spot: Spot, { x, z }: Point): Point {
  const [sin, cos] = [Math.sin(spot.facing), Math.cos(spot.facing)];
  return { x: spot.x + x * cos + z * sin, z: spot.z - x * sin + z * cos };
}

/** And the other way round: a point in the room, as the spot sees it. */
export function seenFrom(spot: Spot, point: Point): Point {
  const [sin, cos] = [Math.sin(spot.facing), Math.cos(spot.facing)];
  const [dx, dz] = [point.x - spot.x, point.z - spot.z];
  return { x: dx * cos - dz * sin, z: dx * sin + dz * cos };
}

export const isWithin = ({ minX, maxX, minZ, maxZ }: Rect, { x, z }: Point): boolean => x >= minX && x <= maxX && z >= minZ && z <= maxZ;

export function contains(block: Block, point: Point): boolean {
  const { x, z } = seenFrom(block, point);
  return Math.abs(x) < block.width / 2 && Math.abs(z) < block.depth / 2;
}

export function distanceToBlock(block: Block, point: Point): number {
  const { x, z } = seenFrom(block, point);
  return Math.hypot(Math.max(0, Math.abs(x) - block.width / 2), Math.max(0, Math.abs(z) - block.depth / 2));
}

export const cornersOf = (block: Block): Point[] =>
  [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z]) => placedAt(block, { x: (x! * block.width) / 2, z: (z! * block.depth) / 2 }));

/** The smallest upright rectangle around all of them. */
export function boundsOf(blocks: Block[]): Rect {
  const corners = blocks.flatMap(cornersOf);
  const [xs, zs] = [corners.map(({ x }) => x), corners.map(({ z }) => z)];
  return { minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs) };
}

/** Two blocks are apart when a line along one of their sides fits between them. Touching is not overlapping. */
export function overlap(a: Block, b: Block): boolean {
  const TOUCHING = 0.02;
  return ![a, b].some((block) => {
    const others = cornersOf(block === a ? b : a).map((corner) => seenFrom(block, corner));
    const isBeside = (axis: "x" | "z", half: number) =>
      others.every((corner) => corner[axis] > half - TOUCHING) || others.every((corner) => corner[axis] < TOUCHING - half);
    return isBeside("x", block.width / 2) || isBeside("z", block.depth / 2);
  });
}

/** Turns the short way round. */
export function turnTowards(from: number, to: number, most: number): number {
  const difference = Math.atan2(Math.sin(to - from), Math.cos(to - from));
  return from + Math.sign(difference) * Math.min(Math.abs(difference), most);
}
