import { ATTACKS, FALLS, FINISHERS, OUT_OF_THE_WAY, PUSHED_BACK } from "../../simulation/fightMoves.ts";
import { GESTURES, type Gesture, type Pose } from "../../simulation/pose.ts";

const LOOPS: Record<Exclude<Pose, Gesture>, true> = {
  stand: true, walk: true, carry: true, run: true, sit: true, type: true, "raise-hand": true, "lean-back": true,
  hold: true, haul: true, tumble: true, splat: true, sleep: true, aim: true, prowl: true, glitch: true, "glitch-seated": true,
  guard: true, victory: true, cheer: true, panic: true,
  browse: true, study: true, forge: true, saw: true, weld: true, operate: true, mix: true, peer: true,
  sip: true, lie: true, dance: true, shuffle: true, "push-ups": true, salute: true, stroke: true,
};

export const isGesture = (pose: Pose): pose is Gesture => pose in GESTURES;

/** What every person's model has to bring along. */
export const CLIPS: readonly Pose[] = [...(Object.keys(LOOPS) as Pose[]), ...(Object.keys(GESTURES) as Gesture[])];

const IN_THE_RING = new Set<string>([ATTACKS, FINISHERS, PUSHED_BACK, OUT_OF_THE_WAY, FALLS].flatMap(Object.keys));

/** Seconds it takes to get into it from whatever came before. A blow would be over before it showed. */
export const fadeInto = (pose: Pose): number => (IN_THE_RING.has(pose) ? 0.1 : 0.25);

/** After these you stay as you are. */
export const isLasting = (pose: Pose): boolean => pose in FALLS;

/** Metres per second at which the feet of a clip don't slide. */
export const STRIDES: Partial<Record<Pose, number>> = { walk: 1.45, carry: 1.45, haul: 1.45, prowl: 1.45, run: 3.6, panic: 3.6 };
