/**
 * What the two in the ring can do, and what it does to the other. The moves are recordings: when each lands
 * and how far it reaches was measured on the people here.
 */
import type { Gesture } from "./pose.ts";

/** What is done to you: a fist in the face, one in the stomach, and something that lifts your chin. */
export type Hurt = Extract<Gesture, "struck" | "winded" | "reeling">;
export type Dodge = Extract<Gesture, "slip" | "duck">;
export type Fall = Extract<Gesture, "knocked-out" | "flung" | "launched">;

export interface Move {
  /** When fists or feet arrive, in seconds from the beginning of the clip. */
  lands: readonly number[];
  /** Metres between the two at that moment. */
  reach: number;
  /** Which way to turn so that it arrives in front of you, in radians. More is further to the left. */
  turned: number;
  /** Where it arrives, in metres from the floor. */
  height: number;
}

export const ATTACKS = {
  "one-two": { lands: [0.2, 0.4], reach: 0.74, turned: -0.08, height: 1.62, hurts: "struck", dodge: "slip" },
  "body-hook": { lands: [0.27], reach: 0.69, turned: 0.1, height: 1.1, hurts: "winded", dodge: "slip" },
  uppercut: { lands: [0.27], reach: 0.6, turned: 0.24, height: 1.5, hurts: "reeling", dodge: "slip" },
  elbow: { lands: [0.27], reach: 0.52, turned: 0.3, height: 1.45, hurts: "struck", dodge: "slip" },
  "side-kick": { lands: [0.27], reach: 1.06, turned: 0, height: 1.3, hurts: "reeling", dodge: "slip" },
  "high-kick": { lands: [0.33], reach: 0.94, turned: 0, height: 1.5, hurts: "struck", dodge: "duck" },
} as const satisfies Partial<Record<Gesture, Move & { hurts: Hurt; dodge: Dodge }>>;
export type Attack = keyof typeof ATTACKS;

/** The last one. Nobody gets up from these. */
export const FINISHERS = {
  roundhouse: { lands: [0.4], reach: 1.04, turned: 0.03, height: 1.5, fall: "knocked-out" },
  "flip-kick": { lands: [0.53], reach: 1, turned: -0.2, height: 1.55, fall: "knocked-out" },
  "spin-kick": { lands: [0.6], reach: 1, turned: -0.35, height: 1.3, fall: "flung" },
  "rising-uppercut": { lands: [0.4], reach: 0.72, turned: 0.6, height: 1.6, fall: "launched" },
} as const satisfies Partial<Record<Gesture, Move & { fall: Fall }>>;
export type Finisher = keyof typeof FINISHERS;

export const MOVES: Record<Attack | Finisher, Move> = { ...ATTACKS, ...FINISHERS };

/** How far it sends you back. You come forward again. */
export const PUSHED_BACK: Record<Hurt, number> = { struck: 0.12, winded: 0.26, reeling: 0.5 };

/** At this many seconds you are out of the way. */
export const OUT_OF_THE_WAY: Record<Dodge, number> = { slip: 0.17, duck: 0.2 };

/** Where you come down, in metres back and to your right, and between which seconds. */
export const FALLS: Record<Fall, { from: number; until: number; back: number; aside: number }> = {
  "knocked-out": { from: 0, until: 1.2, back: 1.08, aside: 0.87 },
  flung: { from: 0.2, until: 1.05, back: 1.25, aside: 0.1 },
  launched: { from: 0.1, until: 0.95, back: 0.88, aside: 0 },
};
