import type { Hole } from "@office/core";
import type { Point } from "./geometry.ts";
import type { Pet } from "./pets.ts";

/**
 * Something that was over in a moment, for whoever shows or plays it. What lasts, like who sits
 * where, is in the simulation itself.
 */
export type Happening = { at: Point; height: number } & (
  /** Your feet leave the floor, and hit somebody or nothing at all. */
  | { what: "swing" | "hit" | "thud" }
  /** Somebody goes through a wall, or through a window with the glass still in it. */
  | { what: "wall-breaks" | "glass-breaks"; hole: Hole }
  /** Somebody meets a wall that holds, and slides down. */
  | { what: "splat" }
  /** Gone in the distance, and back on their chair. */
  | { what: "star" | "back" }
  | { what: "hammer" }
  | { what: "repaired"; hole: Hole }
  | { what: "lifted" | "put-down" }
  /** Your revolver: in your hand or away again, a shot, and one that only hits the wall. */
  | { what: "draw" | "ping" }
  | { what: "bang"; facing: number }
  /** Somebody is hit, falls to pieces, and starts up again on their chair. */
  | { what: "zap"; isFromBehind: boolean }
  | { what: "pop" | "reboot" }
  /** A computer hits something that holds, lands on a car down in the street, and there is a new one on the desk. */
  | { what: "smash" | "car-alarm" | "delivery" }
  /** A desk catches fire and burns, you or the sprinklers do something about it, and it is out. */
  | { what: "ignite" | "crackle" | "alarm" | "foam" | "hiss" | "put-out" }
  /** A fight: the ring comes down, everything up to the last blow, and somebody is right. */
  | { what: "ring-lands" | "bell" | "punch" | "miss" | "cheer" | "knockout" | "victory" }
  | { what: "count"; count: number }
  /** Coins come in, above whoever earned them. */
  | { what: "paid"; coins: number }
  /** The rocket in the workshop is done, and leaves. */
  | { what: "liftoff" }
  | { what: "stroked"; pet: Pet["id"] }
);
