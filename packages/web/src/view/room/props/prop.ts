import type { Object3D } from "three";
import type { Pose } from "../../../simulation/pose.ts";

/** What is being done at each of the places at a piece, in the order of its uses. Null where nobody is. */
export type Doing = readonly (Pose | null)[];

export const isInUse = (doing: Doing): boolean => doing.some((pose) => pose !== null);

/** A piece of furniture made in code. It stands on the floor in the middle of its own drawing and faces the camera. */
export interface Prop {
  object: Object3D;
  /** Each frame, for a piece with something moving on it. */
  update?: (seconds: number, doing: Doing) => void;
}

/** By the id of the piece in simulation/pieces.ts, without the number behind it: "bookcase" makes "bookcase-1" and all the others. They get the whole id. */
export type PropShop = Readonly<Record<string, (id: string) => Prop>>;
