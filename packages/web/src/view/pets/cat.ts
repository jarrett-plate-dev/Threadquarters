import type { Group, Mesh } from "three";
import { ball, box, hoop, lump, tube } from "../shared/shapes.ts";
import { Eyes } from "./eyes.ts";
import { FourLegs } from "./fourLegs.ts";
import { body, joint, mix, type Motion, type PetModel } from "./petModel.ts";

const FUR = "#b7b0a9";
const STRIPE = "#55504f";
const WHITE = "#efe9df";
const PINK = "#d98d8f";
const LEG = 0.17;
const TAIL = { pieces: 5, long: 0.078 };

/** Grey with stripes, so you find it back on a desk. Its tail is never quite still. */
export function buildCat(): PetModel {
  const eyes = new Eyes({ at: [0.064, 0.022, 0.095], radius: 0.047, iris: "#7fc04f", narrow: 0.5 });
  const tail = curl();
  const legs = new FourLegs({
    torso: torso(),
    head: joint(0, 0, 0, head(), eyes.object),
    headAt: { y: 0.14, z: 0.29 },
    tail: tail[0]!,
    tailAt: { y: 0.05, z: -0.08 },
    leg,
    legLength: LEG,
    back: 0.21,
    aside: 0.062,
    liesAt: 0.075,
    stride: 0.36,
  });
  return {
    object: legs.object,
    tall: 0.56,
    move: (motion) => {
      legs.move(motion);
      eyes.update(motion);
      curlUp(tail, motion);
    },
  };
}

function torso(): Mesh {
  const band = (z: number, radius: number) => hoop(STRIPE, radius, 0.024, [0, 0.022, z], { turn: [Math.PI / 2, 0, 0], sides: 14 });
  return body([
    ball(FUR, [0.105, 0.1, 0.2], [0, 0.02, 0.1]),
    ball(WHITE, [0.07, 0.08, 0.07], [0, 0, 0.235]),
    band(-0.01, 0.083), band(0.07, 0.1), band(0.15, 0.096),
    hoop("#c2382f", 0.078, 0.026, [0, 0.07, 0.24], { turn: [0.6, 0, 0], sides: 14 }),
    ball("#e2b04c", 0.022, [0, 0.005, 0.305], { sides: 8 }),
  ]);
}

function head(): Mesh {
  const ears = [-1, 1].flatMap((side) => [
    tube(FUR, [0, 0.062], 0.12, [side * 0.088, 0.13, -0.015], { turn: [0, Math.PI / 4, side * -0.24], sides: 4 }),
    tube(PINK, [0, 0.038], 0.08, [side * 0.086, 0.122, 0.012], { turn: [0, Math.PI / 4, side * -0.24], sides: 4 }),
  ]);
  const whiskers = [-1, 1].flatMap((side) => [-0.12, 0.12].map((slope) => box(WHITE, [0.1, 0.005, 0.005], [side * 0.115, -0.045 + slope * 0.12, 0.115], { turn: [0, side * -0.25, side * slope] })));
  const stripes = [-0.035, 0, 0.035].map((x) => box(STRIPE, [0.016, 0.012, 0.07], [x, 0.118 - Math.abs(x) * 0.3, 0.02], { turn: [0.25, 0, 0] }));
  return body([
    ball(FUR, [0.152, 0.126, 0.122], [0, 0, 0]),
    ...[-1, 1].map((side) => ball(WHITE, [0.04, 0.034, 0.036], [side * 0.026, -0.05, 0.108])),
    lump(PINK, [0.018, 0.013, 0.013], [0, -0.022, 0.138]),
    ...ears, ...whiskers, ...stripes,
  ]);
}

const leg = (): Mesh => body([tube(FUR, [0.036, 0.028], LEG - 0.02, [0, -LEG / 2 + 0.01, 0], { sides: 8 }), ball(WHITE, [0.035, 0.026, 0.045], [0, -LEG + 0.024, 0.01], { sides: 8 })]);

/** From the root to the tip, each on the end of the one before. */
function curl(): Group[] {
  const pieces = Array.from({ length: TAIL.pieces }, (_, index) => {
    const isTip = index === TAIL.pieces - 1;
    return joint(0, index === 0 ? 0 : TAIL.long, 0, body([tube(index % 2 === 0 ? FUR : STRIPE, [isTip ? 0.012 : 0.022, 0.025], TAIL.long + 0.02, [0, TAIL.long / 2, 0], { sides: 8 })]));
  });
  pieces.forEach((piece, index) => pieces[index + 1] && piece.add(pieces[index + 1]!));
  return pieces;
}

/** Up in a question mark when it walks around, and along the floor when it doesn't. */
function curlUp(pieces: Group[], { time, sitting, asleep, beenHappy }: Motion): void {
  const down = Math.max(sitting, asleep);
  pieces.forEach(({ rotation }, index) => {
    const sway = Math.sin(time * 1.6 + beenHappy * 3 - index * 0.8);
    rotation.x = mix(index === 0 ? -0.75 : 0.02 + index * 0.14 + sway * 0.14, index === 0 ? -1.5 + sitting * (1 - asleep) * 0.72 : 0, down);
    rotation.z = mix(sway * 0.16, index === 0 ? 0.5 : 0.42 + sway * 0.1, down);
  });
}
