/** Where the two in the ring put their feet, so that every blow arrives. */
import { isFinisher, landsAt, otherCorner, type Blow, type Corner } from "./blows.ts";
import { ATTACKS, FALLS, FINISHERS, MOVES, PUSHED_BACK } from "./fightMoves.ts";
import { clamp, type Point } from "./geometry.ts";
import { GESTURES } from "./pose.ts";

/** Metres from the middle, when nobody is hitting anybody. Just too far for a fist. */
export const APART = 0.62;

/** You see a blow coming a little. */
const COMES_IN = 0.15;
const GOES_BACK = 0.45;
const STAGGERS = 0.35;
const RECOVERS = 0.8;
/** How much of a fall happens on the other side of the middle. The rest of somebody needs room as well. */
const ACROSS_THE_MIDDLE = { back: 0.32, aside: 0.8 };

/** Compared to somebody's own place, as they see it: forwards, to the right, and turned to the left. */
export interface Step {
  ahead: number;
  aside: number;
  turned: number;
}

const IN_PLACE: Step = { ahead: 0, aside: 0, turned: 0 };

/** The steps of one of them, in seconds from the bell. */
export class Footwork {
  #steps: { at: number; step: Step }[] = [{ at: 0, step: IN_PLACE }];

  at(time: number): Step {
    const next = this.#steps.findIndex(({ at }) => at > time);
    if (next < 0) return this.#steps.at(-1)!.step;
    const [from, to] = [this.#steps[next - 1]!, this.#steps[next]!];
    const part = clamp((time - from.at) / (to.at - from.at), 0, 1);
    const eased = part * part * (3 - 2 * part);
    const between = (a: number, b: number) => a + (b - a) * eased;
    return { ahead: between(from.step.ahead, to.step.ahead), aside: between(from.step.aside, to.step.aside), turned: between(from.step.turned, to.step.turned) };
  }

  /** From wherever they are by then. What they were going to do after that is off. */
  go(from: number, until: number, step: Step): void {
    const here = this.at(from);
    this.#steps = [...this.#steps.filter(({ at }) => at < from), { at: from, step: here }, { at: until, step }];
  }
}

export function footworkFor(blows: readonly Blow[]): readonly [Footwork, Footwork] {
  const both = [new Footwork(), new Footwork()] as const;
  for (const blow of blows) {
    const [by, on] = [both[blow.by], both[otherCorner(blow.by)]];
    const { reach, turned } = MOVES[blow.move];
    const lands = landsAt(blow);
    const hit = on.at(lands);
    const over = Math.max(lands, blow.at + GESTURES[blow.move] - GOES_BACK / 2);
    by.go(blow.at - COMES_IN, lands, { ahead: 2 * APART - hit.ahead - reach, aside: -hit.aside, turned });
    by.go(over, over + GOES_BACK, IN_PLACE);
    if (isFinisher(blow.move)) {
      const { from, until, back, aside } = FALLS[FINISHERS[blow.move].fall];
      on.go(lands + from, lands + until, { ...hit, ahead: hit.ahead - back, aside: hit.aside + aside });
    } else if (blow.damage > 0) {
      on.go(lands, lands + STAGGERS, { ...hit, ahead: hit.ahead - PUSHED_BACK[ATTACKS[blow.move].hurts] });
      on.go(lands + STAGGERS, lands + STAGGERS + RECOVERS, IN_PLACE);
    }
  }
  return both;
}

/** Where the two are for the last blow, from the middle of the ring. Whoever falls has to stay inside the ropes. */
export function placeOfTheLast(blows: readonly Blow[]): Point {
  const { by, move } = blows.at(-1)!;
  if (!isFinisher(move)) return { x: 0, z: 0 };
  const { back, aside } = FALLS[FINISHERS[move].fall];
  return { x: sideOf(by) * back * ACROSS_THE_MIDDLE.back, z: -sideOf(by) * aside * ACROSS_THE_MIDDLE.aside };
}

export const sideOf = (corner: Corner): -1 | 1 => (corner === 0 ? -1 : 1);
