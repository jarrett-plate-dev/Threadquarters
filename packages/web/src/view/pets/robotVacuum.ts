import { Group, type Mesh } from "three";
import { ball, box, glowing, hoop, merged, tube } from "../shared/shapes.ts";
import { shutEye } from "./eyes.ts";
import { body, joint, type PetModel } from "./petModel.ts";

const SHELL = "#d9dadd";
const DARK = "#2a2d34";
const RADIUS = 0.21;
const EYE = 0.062;
/** The wheels turn once in so many metres. */
const BRUSH_TURN = 0.16;

/** Somebody stuck eyes on it, and now it has feelings. */
export function buildRobotVacuum(): PetModel {
  const light = glowing(merged([tube("#5dff8a", 0.02, 0.012, [0, 0.106, -0.1])]));
  const pupils = body([-1, 1].map((side) => ball("#101116", [0.03, 0.03, 0.02], [side * 0.066, 0, 0], { turn: [-0.75, 0, 0], sides: 10 })));
  const lids = body([-1, 1].flatMap((side) => [ball("#a9adb5", EYE * 1.06, [side * 0.066, 0, 0], { sides: 14 }), ...shutEye([side * 0.066, 0.02, EYE * 0.98], EYE * 0.72)]));
  const eyes = joint(0, 0.135, 0.06, body([-1, 1].map((side) => ball("#f4f0e6", EYE, [side * 0.066, 0, 0], { sides: 14 }))), pupils);
  const brushes = [-1, 1].map((side) => joint(side * 0.13, 0.016, 0.145, brush()));
  const trunk = joint(0, 0, 0, hull(), light, eyes, lids);
  return {
    object: new Group().add(trunk, ...brushes),
    tall: 0.34,
    move: ({ time, walked, walking, sitting, asleep, happy, beenSitting, beenAsleep, beenHappy }) => {
      // Quick while it works, slow when it charges.
      const beat = time * 3.2 - (beenSitting + beenAsleep) * 2.3;
      light.visible = beat % 1 < 0.55;
      brushes.forEach(({ rotation }, side) => (rotation.y = (side === 0 ? 1 : -1) * ((walked / BRUSH_TURN) * 2 + beenHappy * 9)));
      trunk.rotation.set(Math.sin(walked * 21) * 0.02 * walking, 0, Math.sin(time * 11) * 0.09 * happy);
      // The pupils are loose, so they roll around in there.
      const shake = walking + happy;
      pupils.position.set(Math.sin(walked * 13 + beenHappy * 5) * 0.017 * shake, 0.036 + Math.sin(walked * 17 + beenHappy * 8) * 0.012 * shake, 0.042);
      eyes.scale.y = 1 - 0.3 * sitting * (1 - asleep);
      lids.visible = asleep > 0.5;
      lids.position.set(0, 0.137 + Math.sin(time * 1.5) * 0.003, 0.064);
      trunk.scale.y = 1 + Math.sin(time * 1.5) * 0.03 * asleep;
    },
  };
}

const hull = (): Mesh =>
  body([
    tube(DARK, RADIUS, 0.05, [0, 0.04, 0], { sides: 28 }),
    tube(SHELL, [RADIUS - 0.012, RADIUS - 0.002], 0.04, [0, 0.08, 0], { sides: 28 }),
    hoop("#4f9fd0", 0.15, 0.01, [0, 0.1, 0], { sides: 28 }),
    tube("#b9bcc2", 0.075, 0.012, [0, 0.104, -0.07], { sides: 20 }),
    // A bumper around the front.
    ...[-2, -1, 0, 1, 2].map((step) => box("#c2382f", [0.105, 0.032, 0.02], [Math.sin(step * 0.46) * (RADIUS + 0.002), 0.05, Math.cos(step * 0.46) * (RADIUS + 0.002)], { turn: [0, step * 0.46, 0] })),
    ...[-1, 1].map((side) => box("#17181c", [0.03, 0.05, 0.08], [side * 0.17, 0.025, -0.03])),
  ]);

const brush = (): Mesh => body([0, 1, 2].map((arm) => box("#e2b04c", [0.17, 0.006, 0.012], [0, 0, 0], { turn: [0, (arm * Math.PI) / 3, 0] })));
