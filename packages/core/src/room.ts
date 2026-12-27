/** What you changed about the office: the furniture you moved, the walls you kicked in, and which team has which side. */

/** Each team has its own half of the room, with a door of its own. The middle is for everybody. */
export const HALVES = ["left", "right"] as const;
export type Half = (typeof HALVES)[number];

/** On the floor, in metres from the middle. Facing in radians: 0 looks towards the camera. */
export interface Placement {
  x: number;
  z: number;
  facing: number;
}

export const WALLS = ["back", "left", "right"] as const;
export type Wall = (typeof WALLS)[number];

/** Where somebody flew through, where your foot went in, or a window without its glass. */
export const HOLE_SHAPES = ["person", "kick", "window"] as const;
export type HoleShape = (typeof HOLE_SHAPES)[number];

export interface Hole {
  id: string;
  wall: Wall;
  /** Its middle: x on the back wall, z on the others. */
  along: number;
  shape: HoleShape;
}

export interface Room {
  /** By the name of the piece. What isn't here stands where it always stood. */
  moved: Readonly<Record<string, Placement>>;
  /** The oldest first. */
  holes: readonly Hole[];
}

export const AS_BUILT: Room = { moved: {}, holes: [] };
