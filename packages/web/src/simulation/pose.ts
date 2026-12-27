/** Done once, from beginning to end, with how many seconds it takes. */
export const GESTURES = {
  post: 2.8,
  file: 6,
  talk: 2.8,
  yell: 3.2,
  drink: 3.4,
  stretch: 2.5,
  "stretch-seated": 2.5,
  dropkick: 1.5,
  kick: 1,
  hammer: 2.2,
  dizzy: 2.4,
  /** At the meeting table. */
  report: 3.2,
  shoot: 0.7,
  reboot: 2.6,
  /** Something heavy, over your head and away. */
  heave: 1.1,
  extinguish: 1.6,
  /** In the ring: what you do, what is done to you, and how it ends. See fightMoves.ts. */
  "one-two": 0.55,
  "body-hook": 0.7,
  uppercut: 0.57,
  elbow: 0.74,
  "side-kick": 0.9,
  "high-kick": 1,
  roundhouse: 1.15,
  "flip-kick": 1.4,
  "spin-kick": 1.2,
  "rising-uppercut": 1.3,
  struck: 0.85,
  winded: 1.1,
  reeling: 1.1,
  slip: 0.67,
  duck: 0.73,
  "knocked-out": 1.35,
  flung: 1.45,
  launched: 1.7,
} as const;
export type Gesture = keyof typeof GESTURES;

/** What a body can be doing. Each has a clip of the same name and length in tools/assets/people/clips.py. */
export type Pose =
  | "stand" | "walk" | "carry" | "run" | "sit" | "type" | "raise-hand" | "lean-back"
  /** With a piece of furniture in both hands. */
  | "hold" | "haul"
  /** Through the air, and flat against a wall that held. */
  | "tumble" | "splat"
  /** Their computer is asleep, and so are they. */
  | "sleep"
  /** With a revolver: standing, and walking. */
  | "aim" | "prowl"
  /** Hit by it. */
  | "glitch" | "glitch-seated"
  /** In the ring, and around it. */
  | "guard" | "victory" | "cheer"
  /** Their desk is on fire. */
  | "panic"
  /** Looking something up: at a shelf, and at a table with a book. */
  | "browse" | "study"
  /** At a workbench: with a hammer, a saw and a blowtorch, and with whatever has buttons. */
  | "forge" | "saw" | "weld" | "operate"
  /** In the lab: with a flask, and at a microscope. */
  | "mix" | "peer"
  /** Between the work. */
  | "sip" | "lie" | "dance" | "shuffle" | "push-ups" | "salute"
  /** On one knee, for something small that likes it. */
  | "stroke"
  | Gesture;

/** The ones done on a chair. */
export const SEATED: ReadonlySet<Pose> = new Set<Pose>(["sit", "type", "raise-hand", "lean-back", "yell", "drink", "stretch-seated", "dizzy", "report", "sleep", "glitch-seated", "reboot", "study"]);

/** The moment in a gesture at which it counts, in seconds: the feet hit, the hammer does, the shot falls, or your hands let go. */
export const KICK_LANDS = { dropkick: 0.46, kick: 0.32 };
export const HAMMER_LANDS = [0.5, 1.1, 1.7];
export const SHOT_FALLS = 0.03;
export const HEAVE_LETS_GO = 0.45;
export const FOAM_LANDS = [0.4, 0.8, 1.2];

/** How long somebody goes on with something that has no end of its own, before the next thing on their list. */
const A_WHILE = 4.5;

/** What somebody is at after so many seconds of doing these over and over. */
export function poseIn(poses: readonly Pose[], seconds: number): Pose {
  const secondsOf = (pose: Pose): number => (pose in GESTURES ? GESTURES[pose as Gesture] : A_WHILE);
  let left = seconds % poses.reduce((sum, pose) => sum + secondsOf(pose), 0);
  return poses.find((pose) => (left -= secondsOf(pose)) < 0) ?? poses[0]!;
}
