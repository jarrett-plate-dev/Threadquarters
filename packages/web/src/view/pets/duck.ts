import { Group, type Mesh } from "three";
import { ball, box, tube } from "../shared/shapes.ts";
import { Eyes } from "./eyes.ts";
import { body, breath, joint, mix, type PetModel } from "./petModel.ts";

const YELLOW = "#f0c234";
const DEEP_YELLOW = "#d9a324";
const ORANGE = "#e8792b";
const HIP = 0.085;
const STRIDE = 0.17;

/** As yellow as the one you explain your bugs to. It waddles. */
export function buildDuck(): PetModel {
  const eyes = new Eyes({ at: [0.054, 0.028, 0.066], radius: 0.034 });
  const head = joint(0, 0.175, 0.085, skull(), eyes.object);
  const [left, right] = [-1, 1].map((side) => joint(side * 0.112, 0.05, 0.05, body([ball(DEEP_YELLOW, [0.022, 0.06, 0.105], [side * 0.006, -0.025, -0.075], { turn: [0.2, 0, 0] })])));
  const trunk = joint(0, 0, 0, torso(), head, left!, right!);
  const feet = [-1, 1].map((side) => joint(side * 0.055, HIP, 0, foot()));
  return {
    object: new Group().add(trunk, ...feet),
    tall: 0.48,
    move: (motion) => {
      const { time, walked, walking, sitting, asleep, happy } = motion;
      const step = (walked / STRIDE) * Math.PI;
      const down = Math.max(sitting, asleep);
      eyes.update(motion);
      trunk.position.y = mix(HIP + 0.085, 0.092, down) + Math.abs(Math.cos(step)) * 0.012 * walking;
      trunk.rotation.set(0, Math.sin(step) * 0.16 * walking, Math.sin(step) * 0.24 * walking);
      const swell = 1 + breath(motion) * mix(0.01, 0.07, asleep);
      trunk.scale.set(swell, swell, 1);
      feet.forEach(({ rotation, position }, side) => {
        const phase = step + side * Math.PI;
        position.y = HIP + Math.max(0, Math.sin(phase)) * 0.045 * walking;
        rotation.x = Math.cos(phase) * 0.55 * walking;
        position.z = 0.05 * down;
      });
      // Asleep it lays its head on its back.
      head.rotation.set(-0.12 * asleep, asleep * 2.5, 0);
      head.position.set(0, mix(0.175, 0.125, asleep), mix(0.085 + Math.sin(step * 2) * 0.018 * walking, 0.03, asleep));
      const flap = happy * (0.7 + 0.7 * Math.sin(time * 24));
      left!.rotation.z = -0.1 - flap;
      right!.rotation.z = 0.1 + flap;
    },
  };
}

const torso = (): Mesh =>
  body([
    ball(YELLOW, [0.122, 0.1, 0.16], [0, 0, 0]),
    ball(YELLOW, [0.085, 0.09, 0.075], [0, 0.06, 0.085]),
    ...[-1, 0, 1].map((side) => tube(side === 0 ? YELLOW : DEEP_YELLOW, [0, 0.04], 0.11, [side * 0.03, 0.055 + (side === 0 ? 0.015 : 0), -0.165], { turn: [-0.95, side * 0.3, 0], sides: 6 })),
  ]);

const skull = (): Mesh =>
  body([
    ball(YELLOW, [0.1, 0.098, 0.096], [0, 0, 0]),
    ball(ORANGE, [0.052, 0.018, 0.07], [0, -0.018, 0.115], { turn: [-0.12, 0, 0] }),
    ball("#c9601f", [0.043, 0.014, 0.05], [0, -0.038, 0.105], { turn: [0.12, 0, 0] }),
    ...[-1, 0, 1].map((side) => tube(YELLOW, [0, 0.014], 0.055, [side * 0.014, 0.108, -0.012], { turn: [-0.3, 0, side * -0.35], sides: 5 })),
  ]);

const foot = (): Mesh => body([tube(ORANGE, 0.012, HIP, [0, -HIP / 2, 0], { sides: 6 }), box(ORANGE, [0.07, 0.014, 0.06], [0, -HIP + 0.007, 0.045]), box(ORANGE, [0.035, 0.014, 0.04], [0, -HIP + 0.007, 0.01])]);
