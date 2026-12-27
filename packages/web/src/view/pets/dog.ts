import type { Mesh } from "three";
import { ball, box, hoop, tube } from "../shared/shapes.ts";
import { Eyes } from "./eyes.ts";
import { FourLegs } from "./fourLegs.ts";
import { body, joint, mix, type PetModel } from "./petModel.ts";

const WHITE = "#e9e1d2";
const BROWN = "#a4622f";
const DARK = "#4a2b1a";
const LEG = 0.25;

/** White with brown patches, and glad to see you. */
export function buildDog(): PetModel {
  const eyes = new Eyes({ at: [0.076, 0.05, 0.125], radius: 0.05, iris: "#5b3a1f" });
  const tail = joint(0, 0, 0, body([tube(BROWN, [0.024, 0.036], 0.16, [0, 0.08, 0], { sides: 8 }), ball(WHITE, [0.03, 0.055, 0.03], [0, 0.18, 0], { sides: 8 })]));
  const [left, right] = [-1, 1].map((side) => joint(side * 0.15, 0.085, -0.02, body([ball(DARK, [0.034, 0.135, 0.08], [side * 0.025, -0.1, 0.01])])));
  const legs = new FourLegs({
    torso: torso(),
    head: joint(0, 0, 0, head(), eyes.object, left!, right!),
    headAt: { y: 0.21, z: 0.42 },
    tail,
    tailAt: { y: 0.1, z: -0.1 },
    leg,
    legLength: LEG,
    back: 0.32,
    aside: 0.088,
    liesAt: 0.11,
    stride: 0.55,
  });
  return {
    object: legs.object,
    tall: 0.78,
    move: (motion) => {
      const { time, walked, walking, asleep, happy, beenHappy } = motion;
      legs.move(motion);
      eyes.update(motion);
      tail.rotation.set(mix(-0.7, -1.75, asleep), 0, Math.sin(time * 11 + beenHappy * 8) * (0.4 + happy * 0.35) * (1 - asleep));
      // They flap a little with each step.
      const flap = 0.16 + Math.abs(Math.sin(walked * 11)) * 0.3 * walking + happy * (0.35 + 0.35 * Math.sin(time * 18));
      left!.rotation.z = -flap;
      right!.rotation.z = flap;
    },
  };
}

const torso = (): Mesh =>
  body([
    ball(WHITE, [0.15, 0.14, 0.27], [0, 0.03, 0.15]),
    ball(BROWN, [0.146, 0.118, 0.17], [0, 0.064, 0.1]),
    ball(WHITE, [0.1, 0.12, 0.09], [0, 0.03, 0.35]),
    hoop("#2f6fb5", 0.112, 0.036, [0, 0.12, 0.355], { turn: [0.75, 0, 0], sides: 16 }),
    ball("#e2b04c", [0.028, 0.03, 0.012], [0, 0.03, 0.452], { sides: 8 }),
  ]);

const head = (): Mesh =>
  body([
    ball(WHITE, [0.17, 0.155, 0.16], [0, 0, 0]),
    // Patches around the eyes, up to the ears.
    ...[-1, 1].map((side) => ball(BROWN, [0.095, 0.125, 0.135], [side * 0.083, 0.036, 0])),
    ball(WHITE, [0.085, 0.066, 0.11], [0, -0.052, 0.15]),
    ball("#17151a", [0.04, 0.03, 0.03], [0, -0.012, 0.25], { sides: 10 }),
    box("#d9737c", [0.05, 0.012, 0.075], [0, -0.112, 0.212], { turn: [0.55, 0, 0] }),
  ]);

const leg = (): Mesh => body([tube(WHITE, [0.05, 0.036], LEG - 0.03, [0, -LEG / 2 + 0.015, 0], { sides: 8 }), ball(WHITE, [0.05, 0.036, 0.066], [0, -LEG + 0.034, 0.016], { sides: 8 })]);
