import { BoxGeometry, Curve, Group, MathUtils, TubeGeometry, Vector3, type BufferGeometry } from "three";
import { between } from "../../cartoon/bits.ts";
import { BRIGHT, Flying, PUFF } from "./flying.ts";
import { isInUse, type Prop } from "./prop.ts";
import { ball, beam, box, glass, glowing, merged, pools, rod, shining, solid, tube, type Part, type Triple } from "../../shared/shapes.ts";
import { Wobble } from "./wobble.ts";

const YELLOW = "#e0a92e";
const BLACK = "#1b1d21";
const METAL = "#50545c";
const STEEL = "#9aa1a8";
const RED = "#c23a30";

/** The glass box is behind, the desk with the buttons in front of it. In front it is lower, so you can see who is in it. */
const BOX = { side: 0.95, back: -0.94, front: 0.52, top: 2.05, topInFront: 1.12, floor: 0.12 };
const BAR = 0.08;
const MIDDLE_Z = (BOX.back + BOX.front) / 2;
const GLOVE = { from: -0.72, hits: -0.27, y: 1.2 };
const SHOWER = 1.95;

const TESTS = ["glove", "shower", "lightning", "spin"] as const;
type Test = (typeof TESTS)[number];
const TEST_SECONDS = 3.4;
/** Seconds after a test began at which the glove comes out. */
const PUNCHES = [0.5, 1.9];
const PUNCH_SECONDS = 0.8;

/** A robot that gets everything thrown at it before a customer does. */
export function buildTestChamber(): Prop {
  const chamber = new TestChamber();
  return { object: chamber.object, update: (seconds, doing) => chamber.update(seconds, isInUse(doing)) };
}

class TestChamber {
  readonly object = new Group();
  readonly #robot = solid(merged(robot()));
  readonly #glove = solid(merged(boxingGlove()));
  readonly #spring = solid(merged([spring()]));
  readonly #bolts = [2, 5].map((seed) => glowing(merged(lightning(seed))));
  readonly #flash = shining(pools("#7fb2ff", 1.1, [0, BOX.floor + 0.02, MIDDLE_Z]));
  readonly #water = new Flying({ shape: PUFF, paint: BRIGHT, count: 80, gravity: 9.8, sizeAt: () => 1, colors: ["#8fd0f5", "#c9ebff", "#5fb0e8"] });
  readonly #leaning = new Wobble(90, 5);
  #which = 0;
  #time = TEST_SECONDS;

  constructor() {
    this.#robot.position.set(0, BOX.floor, MIDDLE_Z);
    this.#glove.position.set(GLOVE.from, GLOVE.y, MIDDLE_Z);
    this.#spring.position.set(-BOX.side + 0.1, GLOVE.y, MIDDLE_Z);
    this.object.add(solid(merged([...chamber(), ...desk()])), glass(merged(panes())), glowing(merged(buttons())), this.#robot, this.#glove, this.#spring, ...this.#bolts, this.#flash, this.#water.object);
    this.#showPunch(0);
    this.#showLightning(false);
  }

  /** A test that has begun is finished, also when everybody walks away. */
  update(seconds: number, isWanted: boolean): void {
    if (this.#time >= TEST_SECONDS && isWanted) {
      this.#time = 0;
      this.#which = (this.#which + 1) % TESTS.length;
    }
    const isTesting = this.#time < TEST_SECONDS;
    if (isTesting) this.#play(TESTS[this.#which]!, this.#time, (this.#time += seconds));
    this.#robot.rotation.z = -this.#leaning.update(seconds);
    this.#water.update(seconds);
  }

  #play(test: Test, before: number, now: number): void {
    const isOver = now >= TEST_SECONDS;
    switch (test) {
      case "glove":
        return this.#punch(before, now);
      case "shower":
        for (let left = isOver ? 0 : this.#water.due(now - before, 110); left > 0; left--) this.#water.launch(between(-0.28, 0.28), SHOWER, MIDDLE_Z + between(-0.28, 0.28), 0, -1, 0, between(0.03, 0.055), 0.52);
        this.#robot.rotation.y = isOver ? 0 : Math.sin(now * 34) * 0.07;
        return;
      case "lightning": {
        const isFlashing = !isOver && now % 0.9 < 0.5 && Math.random() > 0.3;
        this.#showLightning(isFlashing);
        this.#robot.position.x = isFlashing ? between(-0.03, 0.03) : 0;
        return;
      }
      case "spin":
        this.#robot.rotation.y = isOver ? 0 : turnsIn(now / TEST_SECONDS) * 2 * Math.PI;
    }
  }

  #punch(before: number, now: number): void {
    let reach = 0;
    for (const begin of PUNCHES) {
      const part = (now - begin) / PUNCH_SECONDS;
      if (part > 0 && part < 1) reach = part < 0.15 ? part / 0.15 : 1 - (part - 0.15) / 0.85;
      const hits = begin + PUNCH_SECONDS * 0.15;
      if (before < hits && now >= hits) this.#leaning.push(4.6);
    }
    this.#showPunch(reach);
  }

  /** From 0, folded away in its box, to 1. */
  #showPunch(reach: number): void {
    this.#glove.visible = this.#spring.visible = reach > 0;
    this.#glove.position.x = GLOVE.from + (GLOVE.hits - GLOVE.from) * reach;
    this.#spring.scale.x = Math.max(0.05, this.#glove.position.x - 0.1 - this.#spring.position.x);
  }

  #showLightning(isFlashing: boolean): void {
    const strikes = this.#bolts[Math.random() < 0.5 ? 0 : 1];
    for (const bolt of this.#bolts) bolt.visible = isFlashing && bolt === strikes;
    this.#flash.visible = isFlashing;
  }
}

const TURNS = 6;
/** Slowly, then fast, then slowly again, and back with its face to you. */
const turnsIn = (part: number): number => TURNS * part * part * (3 - 2 * part);

/** Black and yellow. */
function striped(from: Triple, to: Triple): Part[] {
  const [start, end] = [new Vector3(...from), new Vector3(...to)];
  const count = Math.round(start.distanceTo(end) / 0.16);
  const joint = (index: number): Triple => start.clone().lerp(end, index / count).toArray();
  return Array.from({ length: count }, (_, index) => beam(index % 2 ? BLACK : YELLOW, BAR, joint(index), joint(index + 1)));
}

function chamber(): Part[] {
  const { side, back, front, top, topInFront, floor } = BOX;
  return [
    box(METAL, [side * 2, floor, front - back], [0, floor / 2, MIDDLE_Z]),
    box("#c9ccc9", [side * 2 - 0.1, 0.012, front - back - 0.1], [0, floor, MIDDLE_Z]),
    tube(RED, 0.5, 0.008, [0, floor + 0.006, MIDDLE_Z], { sides: 28 }),
    tube("#e6e2d8", 0.38, 0.01, [0, floor + 0.007, MIDDLE_Z], { sides: 28 }),
    tube(RED, 0.25, 0.012, [0, floor + 0.008, MIDDLE_Z], { sides: 28 }),
    ...[-side, side].flatMap((x) => [...striped([x, 0, back], [x, top, back]), ...striped([x, 0, front], [x, topInFront, front]), ...striped([x, top, back], [x, topInFront, front])]),
    ...striped([-side, top, back], [side, top, back]),
    ...striped([-side, topInFront, front], [side, topInFront, front]),
    // The shower on its pipe, and the box the glove comes out of.
    rod(STEEL, 0.025, [0, top, back], [0, top, MIDDLE_Z]),
    tube(STEEL, [0.04, 0.16], 0.09, [0, top - 0.05, MIDDLE_Z], { sides: 14 }),
    box(METAL, [0.16, 0.34, 0.34], [-side + 0.1, GLOVE.y, MIDDLE_Z]),
    box(RED, [0.02, 0.24, 0.24], [-side + 0.19, GLOVE.y, MIDDLE_Z]),
    // Where the lightning comes from.
    ...[-0.55, 0.55].flatMap((x) => [rod(STEEL, 0.02, [x, top, back], [x, top - 0.12, MIDDLE_Z - 0.35]), ball("#d9a441", 0.06, [x, top - 0.13, MIDDLE_Z - 0.34])]),
  ];
}

function panes(): Part[] {
  const { side, back, front, top, topInFront, floor } = BOX;
  const blue = "#a9d4e6";
  const pane = (z: number, upTo: number) => box(blue, [side * 2, upTo - floor, 0.012], [0, (upTo + floor) / 2, z]);
  return [pane(back, top), pane(front, topInFront), ...[-side, side].map((x) => ({ color: blue, shape: sidePane(x) }))];
}

/** Lower in front. */
function sidePane(x: number): BufferGeometry {
  const { back, front, top, topInFront, floor } = BOX;
  const shape = new BoxGeometry(0.012, 1, front - back).translate(x, 0.5, MIDDLE_Z);
  const corners = shape.getAttribute("position");
  for (let corner = 0; corner < corners.count; corner++) {
    const height = corners.getZ(corner) > MIDDLE_Z ? topInFront : top;
    corners.setY(corner, MathUtils.lerp(floor, height, corners.getY(corner)));
  }
  shape.computeVertexNormals();
  return shape;
}

const SLOPE = 0.45;

function desk(): Part[] {
  return [
    box("#3f4650", [1.5, 0.8, 0.3], [0, 0.4, 0.8]),
    box("#d8d2c2", [1.56, 0.05, 0.4], [0, 0.88, 0.79], { turn: [SLOPE, 0, 0] }),
    box(BLACK, [1.4, 0.05, 0.3], [0, 0.885, 0.792], { turn: [SLOPE, 0, 0] }),
    ...[-0.62, 0.62].map((x) => box(YELLOW, [0.08, 0.8, 0.31], [x, 0.4, 0.8])),
    rod(STEEL, 0.014, [0, 0.9, 0.8], [0.04, 1.06, 0.84]),
    ball(RED, 0.035, [0.04, 1.07, 0.84]),
  ];
}

/** On the slope, in two rows. */
function buttons(): Part[] {
  const onSlope = (color: string, size: Triple, x: number, up: number) => box(color, size, [x, 0.918 + up * Math.sin(SLOPE), 0.805 - up * Math.cos(SLOPE)], { turn: [SLOPE, 0, 0] });
  const colors = ["#ff5a4a", "#ffb03a", "#5fe08a", "#6fc3f0"];
  return [
    ...[-0.5, 0.5].flatMap((middle) => colors.flatMap((color, index) => [onSlope(color, [0.06, 0.02, 0.05], middle - 0.13 + index * 0.087, -0.06)])),
    ...[-0.5, 0.5].map((x) => onSlope("#2f9e63", [0.3, 0.012, 0.09], x, 0.06)),
    ...[-0.58, -0.5, -0.42, 0.42, 0.5, 0.58].map((x, index) => onSlope("#c8ffd8", [0.05, 0.016, 0.02], x, 0.04 + (index % 3) * 0.02)),
  ];
}

/** Its arms are out, so you see from above what it is. 0 is the floor it stands on. */
function robot(): Part[] {
  const [skin, joint] = ["#d9862f", "#33383f"];
  return [
    ...[-1, 1].flatMap((side) => [
      box(joint, [0.15, 0.07, 0.24], [side * 0.12, 0.035, 0.03]),
      rod(skin, 0.06, [side * 0.12, 0.08, 0], [side * 0.11, 0.62, 0]),
      ball(joint, 0.068, [side * 0.12, 0.36, 0], { sides: 8 }),
      ball(joint, 0.075, [side * 0.24, 1.1, 0], { sides: 8 }),
      rod(skin, 0.05, [side * 0.26, 1.1, 0], [side * 0.45, 0.9, 0.05]),
      ball(joint, 0.055, [side * 0.45, 0.9, 0.05], { sides: 8 }),
      rod(skin, 0.045, [side * 0.45, 0.9, 0.05], [side * 0.53, 0.68, 0.16]),
      ball("#e6e2d8", 0.065, [side * 0.54, 0.65, 0.18], { sides: 8 }),
      ball("#f4f7f7", [0.045, 0.045, 0.02], [side * 0.065, 1.42, 0.165], { sides: 10 }),
      ball(joint, [0.02, 0.02, 0.012], [side * 0.06, 1.415, 0.184], { sides: 8 }),
      tube(joint, 0.045, 0.05, [side * 0.19, 1.39, 0], { turn: [0, 0, Math.PI / 2] }),
    ]),
    box(joint, [0.3, 0.12, 0.18], [0, 0.66, 0]),
    tube(skin, [0.22, 0.16], 0.44, [0, 0.93, 0]),
    tube(joint, 0.055, 0.12, [0, 1.19, 0]),
    ball(skin, [0.18, 0.2, 0.18], [0, 1.4, 0], { sides: 14 }),
    box(joint, [0.12, 0.018, 0.02], [0, 1.31, 0.158]),
    ...crashMark([0, 0.96, 0.196], 0.11, [Math.PI / 2 - 0.1, 0, 0]),
    ...crashMark([0, 1.6, 0], 0.09, [0, 0, 0]),
  ];
}

/** The round black and white mark that cars in a crash test have too. */
const crashMark = (at: Triple, radius: number, turn: Triple): Part[] =>
  [0, 1, 2, 3].map((quarter) => ({ color: quarter % 2 ? BLACK : "#f0ece0", shape: quarterDisc(radius, quarter).rotateX(turn[0]).translate(...at) }));

function quarterDisc(radius: number, quarter: number): BufferGeometry {
  const { shape } = tube(BLACK, radius, 0.012, [0, 0, 0], { sides: 16 });
  const loose = shape.toNonIndexed();
  const place = loose.getAttribute("position");
  // Only the triangles in this quarter stay.
  const middle = (corner: number, axis: "getX" | "getZ") => (place[axis](corner) + place[axis](corner + 1) + place[axis](corner + 2)) / 3;
  const kept = Array.from({ length: place.count / 3 }, (_, triangle) => triangle * 3).filter((corner) => {
    const [x, z] = [middle(corner, "getX"), middle(corner, "getZ")];
    return (x > 0 ? 0 : 1) + (z > 0 ? 0 : 2) === [0, 1, 3, 2][quarter];
  });
  loose.setIndex(kept.flatMap((corner) => [corner, corner + 1, corner + 2]));
  return loose.toNonIndexed();
}

const boxingGlove = (): Part[] => [
  ball(RED, [0.14, 0.125, 0.12], [0, 0, 0]),
  ball(RED, [0.075, 0.05, 0.05], [0.01, 0.06, 0.1]),
  tube("#e6e2d8", 0.08, 0.07, [-0.13, 0, 0], { turn: [0, 0, Math.PI / 2] }),
];

class Coil extends Curve<Vector3> {
  override getPoint(part: number): Vector3 {
    const angle = part * 7 * 2 * Math.PI;
    return new Vector3(part, Math.cos(angle) * 0.07, Math.sin(angle) * 0.07);
  }
}
/** One metre long, to be pressed together. */
const spring = (): Part => ({ color: "#c6ced6", shape: new TubeGeometry(new Coil(), 90, 0.014, 5) });

/** From both ends of the roof to the head. */
function lightning(seed: number): Part[] {
  return [-0.55, 0.55].flatMap((from) => {
    const joints: Triple[] = Array.from({ length: 6 }, (_, index) => {
      const part = index / 5;
      const aside = index === 0 || index === 5 ? 0 : Math.sin(seed * 7 + index * 4.1 + from) * 0.13;
      return [from * (1 - part) + aside, BOX.top - 0.13 - part * 0.42, MIDDLE_Z - 0.34 * (1 - part) + aside * 0.6];
    });
    return joints.slice(1).map((joint, index) => rod("#d6ecff", 0.017, joints[index]!, joint, { sides: 5 }));
  });
}
