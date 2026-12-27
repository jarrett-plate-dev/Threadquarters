import { Group, type Mesh } from "three";
import { ball, box, tube, type Part } from "../shared/shapes.ts";
import { Eyes } from "./eyes.ts";
import { body, breath, joint, mix, type PetModel } from "./petModel.ts";

const GREEN = "#5c9a4a";
const DEEP_GREEN = "#3f7438";
const BELLY = "#d8cf94";
const SPIKE = "#e0782f";
const TOOTH = "#f4efdf";
const HIP = 0.36;
const STRIDE = 0.95;

/** The best of 65 million years ago, with arms to match. It stomps. */
export function buildDinosaur(): PetModel {
  const eyes = new Eyes({ at: [0.112, 0.105, 0.03], radius: 0.066, iris: "#e8b93a", narrow: 0.6 });
  const jaw = joint(0, -0.045, -0.02, lowerJaw());
  const head = joint(0, 0.26, 0.2, skull(), jaw, eyes.object);
  const tip = joint(0, 0.0, -0.24, body([tube(GREEN, [0.0, 0.075], 0.3, [0, 0.02, -0.13], { turn: [-Math.PI / 2 + 0.12, 0, 0], sides: 10 }), spike(0.06, -0.06, 0.04)]));
  const tail = joint(0, -0.02, -0.16, body([tube(GREEN, [0.075, 0.15], 0.3, [0, 0, -0.12], { turn: [-Math.PI / 2 - 0.08, 0, 0], sides: 12 }), spike(0.13, -0.05, 0.06), spike(0.1, -0.17, 0.05)]), tip);
  const arms = joint(0, 0.055, 0.2, body([-1, 1].flatMap((side) => [tube(DEEP_GREEN, 0.02, 0.09, [side * 0.12, 0, 0.03], { turn: [1.1, 0, 0], sides: 6 }), ...[-1, 1].map((claw) => box(TOOTH, [0.01, 0.01, 0.03], [side * 0.12 + claw * 0.012, -0.022, 0.08]))])));
  const trunk = joint(0, HIP, 0, torso(), head, tail, arms);
  const legs = [-1, 1].map((side) => joint(side * 0.13, HIP, -0.02, leg()));
  return {
    object: new Group().add(trunk, ...legs),
    tall: 0.98,
    move: (motion) => {
      const { time, walked, walking, sitting, asleep, happy } = motion;
      const step = (walked / STRIDE) * 2 * Math.PI;
      const down = Math.max(sitting, asleep);
      eyes.update(motion);
      // Highest halfway a step, and then all of its weight comes down.
      trunk.position.y = mix(HIP, 0.24, down) + Math.abs(Math.sin(step)) * 0.06 * walking;
      trunk.rotation.set(0.05 * walking + 0.12 * asleep - 0.12 * sitting, Math.sin(step) * 0.1 * walking, Math.cos(step) * 0.11 * walking);
      const swell = 1 + breath(motion) * mix(0.012, 0.06, asleep);
      trunk.scale.set(swell, swell, 1);
      legs.forEach(({ rotation, position }, side) => {
        const phase = step + side * Math.PI;
        rotation.x = mix(Math.sin(phase) * 0.6 * walking, -1.15, down);
        position.y = mix(HIP + Math.max(0, Math.cos(phase)) * 0.1 * walking, 0.16, down);
      });
      head.position.set(0, mix(0.26, 0.0, asleep), mix(0.2, 0.36, asleep));
      head.rotation.set(Math.sin(step * 2) * 0.06 * walking - 0.3 * happy, Math.sin(time * 0.6) * 0.14 * (1 - asleep), 0);
      jaw.rotation.x = 0.1 + 0.5 * happy * (0.6 + 0.4 * Math.sin(time * 13)) - 0.08 * asleep;
      arms.rotation.x = Math.sin(time * 16) * 0.5 * happy + Math.sin(step * 2) * 0.15 * walking;
      const sway = Math.sin(time * 1.3) * 0.12 * (1 - asleep) - Math.sin(step) * 0.28 * walking;
      tail.rotation.set(mix(0, 0.22, down) + 0.06, sway + 0.5 * asleep, 0);
      tip.rotation.set(-0.12, sway * 1.3 + 0.7 * asleep, 0);
    },
  };
}

const spike = (y: number, z: number, size: number): Part => tube(SPIKE, [0, size * 0.62], size * 1.7, [0, y + size * 0.3, z], { turn: [-0.35, Math.PI / 4, 0], sides: 4 });

const torso = (): Mesh =>
  body([
    ball(GREEN, [0.19, 0.2, 0.25], [0, 0.04, 0.02], { turn: [-0.5, 0, 0], sides: 14 }),
    ball(BELLY, [0.15, 0.18, 0.2], [0, 0.0, 0.075], { turn: [-0.5, 0, 0], sides: 14 }),
    ball(GREEN, [0.115, 0.15, 0.12], [0, 0.18, 0.14], { turn: [0.35, 0, 0] }),
    ...[[0.2, -0.13, 0.06], [0.27, -0.01, 0.07], [0.33, 0.08, 0.06]].map(([y, z, size]) => spike(y!, z!, size!)),
    ...[[-0.15, 0.13, -0.05], [0.15, 0.1, 0.04], [0.12, 0.18, -0.08], [-0.12, 0.19, 0.02]].map(([x, y, z]) => ball(DEEP_GREEN, [0.05, 0.035, 0.045], [x!, y!, z!], { turn: [0, 0, x! * -6], sides: 8 })),
  ]);

const skull = (): Mesh =>
  body([
    ball(GREEN, [0.16, 0.13, 0.17], [0, 0.03, 0.02], { sides: 14 }),
    ball(GREEN, [0.125, 0.082, 0.16], [0, 0.005, 0.2], { sides: 14 }),
    ...[-1, 1].map((side) => ball(DEEP_GREEN, [0.016, 0.012, 0.014], [side * 0.042, 0.052, 0.335], { sides: 6 })),
    ...[-1, 1].flatMap((side) => [0.12, 0.18, 0.24, 0.3].map((z) => tube(TOOTH, [0.013, 0], 0.036, [side * (0.125 - (z - 0.12) * 0.32), -0.052, z], { sides: 4 }))),
    spike(0.13, -0.05, 0.055),
  ]);

const lowerJaw = (): Mesh => body([ball(BELLY, [0.105, 0.036, 0.16], [0, -0.022, 0.18], { sides: 12 }), ball("#b8464a", [0.075, 0.014, 0.12], [0, 0.006, 0.18], { sides: 10 })]);

const leg = (): Mesh =>
  body([
    ball(GREEN, [0.085, 0.14, 0.115], [0, -0.06, 0.01]),
    tube(GREEN, [0.05, 0.046], 0.17, [0, -0.22, -0.02], { sides: 10 }),
    ball(DEEP_GREEN, [0.078, 0.046, 0.115], [0, -HIP + 0.044, 0.045], { sides: 10 }),
    ...[-1, 0, 1].map((toe) => tube(TOOTH, [0, 0.016], 0.05, [toe * 0.042, -HIP + 0.026, 0.155 - Math.abs(toe) * 0.018], { turn: [Math.PI / 2, 0, 0], sides: 5 })),
  ]);
