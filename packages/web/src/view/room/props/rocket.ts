import { BufferGeometry, ExtrudeGeometry, Group, IcosahedronGeometry, Shape, type Mesh } from "three";
import { PIECES } from "../../../simulation/pieces.ts";
import { between } from "../../cartoon/bits.ts";
import { BRIGHT, Flying, MATT, PUFF } from "./flying.ts";
import { HotSpot } from "./hotSpot.ts";
import type { Doing, Prop } from "./prop.ts";
import { ball, box, glowing, hoop, merged, once, pools, rod, shining, solid, star, tube, turned, type Part, type Triple } from "../../shared/shapes.ts";

const WHITE = "#e6e2d8";
const RED = "#b8322a";
const METAL = "#50545c";
const DARK = "#25282e";
const BRASS = "#c9a04e";
const YELLOW = "#e0a92e";

const PAD = { radius: 0.9, height: 0.14 };
const BAR = 0.035;
/** From whoever stands at it to where their sparks fly. */
const REACH = 0.72;
const HANDS = 0.9;

const POPS_IN = 0.55;
/** It shakes for so long before it leaves, and is gone at this height. */
const SHAKES_FOR = 1.4;
const OUT_OF_SIGHT = 14;
/** Metres per second faster, each second. Out of sight just before the 7 seconds are over. */
const ACCELERATION = 1.03;

export interface Rocket extends Prop {
  /** From 0 to 1 is how much of it is built. `liftoff` is the seconds since it took off, and null while it stands there. */
  show(state: { progress: number; liftoff: number | null }): void;
}

export const buildRocket = (): Rocket => new RocketModel();

class RocketModel implements Rocket {
  readonly object = new Group();
  readonly #ship = new Group();
  /** Both are the same shape. One draws what was there, the other what is new. */
  readonly #built: Mesh;
  readonly #fresh: Mesh;
  readonly #ends: readonly number[];
  readonly #scaffold = solid(merged(scaffold()));
  readonly #fire = new Group().add(glowing(merged(fire())));
  readonly #glow = shining(pools("#ff9a3a", 2.2, [0, 0.02, 0]));
  readonly #flames = new Flying({ shape: new IcosahedronGeometry(0.5, 0), paint: BRIGHT, count: 40, gravity: 0, drag: 1.5, sizeAt: (part) => 1 - part, tumbles: true, colors: ["#ffd24a", "#ff8a1f", "#ff5a1c", "#fff1b8"] });
  readonly #smoke = new Flying({ shape: PUFF, paint: MATT, count: 70, gravity: -0.35, drag: 1.3, sizeAt: (part) => Math.min(1, part * 5) * (1 - part ** 3), colors: ["#d8d2c6", "#bfb8ac", "#e8e2d4", "#a59e94"] });
  readonly #hotSpots = (PIECES["rocket"]!.uses ?? []).map(({ at }) => new HotSpot([at.x + Math.sin(at.facing) * REACH, HANDS, at.z + Math.cos(at.facing) * REACH], HANDS - PAD.height));
  #steps: number | null = null;
  #settled = 0;
  #pop = 1;
  #liftoff: number | null = null;

  constructor() {
    const { shape, ends } = ship();
    this.#built = solid(sharing(shape));
    this.#fresh = solid(sharing(shape));
    this.#ends = ends;
    this.#fire.position.y = 0.36;
    this.#ship.position.y = PAD.height;
    this.#ship.add(this.#built, this.#fresh, this.#fire);
    this.object.add(solid(merged(pad())), this.#scaffold, this.#ship, this.#glow, this.#flames.object, this.#smoke.object, ...this.#hotSpots.map(({ object }) => object));
    this.show({ progress: 0, liftoff: null });
    // The first time you see it, it simply stands there.
    this.#steps = null;
  }

  show({ progress, liftoff }: { progress: number; liftoff: number | null }): void {
    this.#liftoff = liftoff;
    const height = this.#height;
    this.#ship.position.y = PAD.height + height;
    this.#ship.visible = height < OUT_OF_SIGHT;
    this.#fire.visible = liftoff !== null;
    this.#glow.visible = liftoff !== null && height < 5;
    this.#scaffold.visible = liftoff === null && progress < 1;

    // Something always stands on the pad, or they would be welding thin air.
    const steps = liftoff !== null ? STEPS.length : Math.max(1, Math.floor(Math.min(1, progress) * STEPS.length + 0.001));
    if (steps === this.#steps) return;
    const isNew = this.#steps !== null && steps > this.#steps && liftoff === null;
    this.#settled = isNew ? this.#steps! : steps;
    this.#pop = isNew ? 0 : 1;
    this.#steps = steps;
    this.#divide();
  }

  update(seconds: number, doing: Doing): void {
    this.#popIn(seconds);
    this.#hotSpots.forEach((hotSpot, place) => hotSpot.update(seconds, doing[place] ?? null));
    if (this.#liftoff !== null) this.#burn(seconds);
    this.#flames.update(seconds);
    this.#smoke.update(seconds);
  }

  get #height(): number {
    const flown = Math.max(0, (this.#liftoff ?? 0) - SHAKES_FOR);
    return (ACCELERATION * flown * flown) / 2;
  }

  #divide(): void {
    const [settled, all] = [this.#ends[this.#settled]!, this.#ends[this.#steps ?? 0]!];
    this.#built.geometry.setDrawRange(0, settled);
    this.#built.visible = settled > 0;
    this.#fresh.geometry.setDrawRange(settled, all - settled);
    this.#fresh.visible = all > settled;
  }

  #popIn(seconds: number): void {
    if (this.#pop === 1) return;
    this.#pop = Math.min(1, this.#pop + seconds / POPS_IN);
    const size = overshooting(this.#pop);
    const middle = STEPS[this.#settled]!.middle;
    this.#fresh.scale.setScalar(size);
    this.#fresh.position.y = middle * (1 - size);
    if (this.#pop < 1) return;
    this.#settled = this.#steps ?? 0;
    this.#divide();
  }

  #burn(seconds: number): void {
    const height = this.#height;
    const isFlying = height > 0;
    const shake = isFlying ? 0.012 : 0.03;
    this.#ship.position.x = between(-shake, shake);
    this.#ship.position.z = between(-shake, shake);
    this.#ship.rotation.z = between(-shake, shake) * 0.4;
    this.#fire.scale.set(between(0.85, 1.1), between(0.75, 1.15) * Math.min(1, 0.3 + this.#liftoff!), between(0.85, 1.1));
    this.#glow.scale.setScalar(between(0.85, 1.1));
    if (height > OUT_OF_SIGHT) return;
    for (let left = this.#flames.due(seconds, 45); left > 0; left--)
      this.#flames.launch(between(-0.15, 0.15), PAD.height + height + 0.1, between(-0.15, 0.15), between(-1.3, 1.3), isFlying ? -2.5 : 0.3, between(-1.3, 1.3), between(0.15, 0.32), between(0.3, 0.6));
    // Along the floor as long as it is near, and a trail after that.
    const isNear = height < 3;
    for (let left = this.#smoke.due(seconds, isNear ? 32 : 14); left > 0; left--) {
      const [angle, speed] = [between(0, 2 * Math.PI), isNear ? between(1.4, 3) : 0.3];
      this.#smoke.launch(Math.cos(angle) * 0.4, isNear ? 0.25 : height - 0.6, Math.sin(angle) * 0.4, Math.cos(angle) * speed, between(0, 0.5), Math.sin(angle) * speed, between(0.4, 0.85), between(1.3, 2.4));
    }
  }
}

/** From 0 to 1, a little too big on the way. */
const overshooting = (part: number): number => 1 + 2.7 * (part - 1) ** 3 + 1.7 * (part - 1) ** 2;

/** The same corners, of which each may draw another part. */
function sharing(shape: BufferGeometry): BufferGeometry {
  const other = new BufferGeometry();
  for (const [name, values] of Object.entries(shape.attributes)) other.setAttribute(name, values);
  return other;
}

interface Step {
  /** It grows out of here when it is new. */
  middle: number;
  parts: () => Part[];
}

/** From the engine up. Together they are 3.2 metres high on their pad. */
const STEPS: readonly Step[] = [
  { middle: 0.25, parts: engines },
  { middle: 0.5, parts: fins },
  { middle: 0.6, parts: () => [hull(WHITE, [[0.27, 0.36], [0.4, 0.6], [0.46, 0.85]]), ...deck(0.455, 0.84)] },
  { middle: 0.93, parts: belt },
  { middle: 1.25, parts: () => [hull(WHITE, [[0.475, 1.01], [0.485, 1.25], [0.47, 1.5]]), ...rivets(0.485, 1.08), ...deck(0.47, 1.49)] },
  { middle: 1.25, parts: porthole },
  { middle: 1.25, parts: sideTanks },
  { middle: 1.8, parts: () => [hull(RED, [[0.478, 1.5], [0.468, 1.58]]), hull(WHITE, [[0.462, 1.58], [0.41, 1.85], [0.33, 2.1]]), ...rivets(0.468, 1.66), ...deck(0.33, 2.09)] },
  { middle: 2.4, parts: () => [hull(BRASS, [[0.345, 2.08], [0.335, 2.14]]), hull(RED, [[0.325, 2.14], [0.23, 2.42], [0.1, 2.68], [0.02, 2.8]])] },
  { middle: 2.9, parts: () => [rod(METAL, 0.016, [0, 2.75, 0], [0, 2.98, 0]), ball(YELLOW, 0.06, [0, 3, 0]), ...[-0.75, 0.75, 2.6, 3.7].map((angle) => star(YELLOW, 0.085, [Math.sin(angle) * 0.405, 1.86, Math.cos(angle) * 0.405], { turn: [-0.22, angle, 0] }))] },
];

/** The steps one after the other in one shape, and how many corners there are after each. */
const ship = once(() => {
  const shapes = STEPS.map(({ parts }) => merged(parts()));
  const ends = [0];
  for (const shape of shapes) ends.push(ends.at(-1)! + shape.getAttribute("position").count);
  return { shape: merged(STEPS.flatMap(({ parts }) => parts())), ends };
});

const hull = (color: string, outline: [number, number][]): Part => turned(color, outline, [0, 0, 0], { sides: 20 });

function engines(): Part[] {
  const bell = (x: number, z: number, size: number) => turned(METAL, [[0.13 * size, 0], [0.09 * size, 0.12], [0.05 * size, 0.24]], [x, 0.04, z], { sides: 12 });
  return [
    bell(0, 0.02, 1.4),
    ...[0.5, 2.6, 4.7].map((angle) => bell(Math.cos(angle) * 0.2, Math.sin(angle) * 0.2, 0.9)),
    tube(DARK, [0.29, 0.24], 0.1, [0, 0.33, 0], { sides: 20 }),
  ];
}

/** Four of them, that it also stands on. */
function fins(): Part[] {
  const outline = new Shape();
  outline.moveTo(0.3, 0.95);
  outline.quadraticCurveTo(0.62, 0.72, 0.72, 0.02);
  outline.lineTo(0.6, 0.02);
  outline.quadraticCurveTo(0.5, 0.34, 0.26, 0.38);
  return [1, 3, 5, 7].flatMap((eighth): Part[] => {
    const angle = (eighth * Math.PI) / 4;
    const fin = new ExtrudeGeometry(outline, { depth: 0.05, bevelEnabled: false, curveSegments: 6 }).translate(0, 0, -0.025).rotateY(angle);
    return [{ color: RED, shape: fin }, tube(DARK, 0.06, 0.03, [Math.cos(angle) * 0.66, 0.015, -Math.sin(angle) * 0.66])];
  });
}

/** Red and white squares all the way round. */
function belt(): Part[] {
  const squares = 16;
  return [
    hull(DARK, [[0.462, 0.85], [0.474, 1.01]]),
    ...deck(0.47, 1),
    ...Array.from({ length: squares * 2 }, (_, index) => {
      const [angle, row] = [((index % squares) / squares) * 2 * Math.PI, Math.floor(index / squares)];
      const color = (index + row) % 2 === 0 ? RED : WHITE;
      return box(color, [0.185, 0.08, 0.02], [Math.sin(angle) * 0.465, 0.89 + row * 0.08, Math.cos(angle) * 0.465], { turn: [0, angle, 0] });
    }),
  ];
}

/** What you see from above as long as it isn't finished. */
const deck = (radius: number, y: number): Part[] => [
  tube(DARK, radius - 0.004, 0.01, [0, y - 0.005, 0], { sides: 20 }),
  tube(METAL, radius * 0.45, 0.05, [0, y, 0]),
  ...[0.4, 2.5, 4.6].map((angle) => rod(BRASS, 0.018, [0, y + 0.01, 0], [Math.cos(angle) * radius * 0.85, y + 0.01, Math.sin(angle) * radius * 0.85], { sides: 5 })),
];

const rivets = (radius: number, y: number): Part[] =>
  Array.from({ length: 12 }, (_, index) => {
    const angle = ((index + 0.5) / 12) * 2 * Math.PI;
    return ball(METAL, 0.014, [Math.sin(angle) * radius, y, Math.cos(angle) * radius], { sides: 5 });
  });

function porthole(): Part[] {
  const flat = { turn: [Math.PI / 2, 0, 0] as Triple, sides: 18 };
  return [
    tube(BRASS, 0.19, 0.1, [0, 1.28, 0.45], flat),
    tube("#27506e", 0.15, 0.1, [0, 1.28, 0.458], flat),
    tube("#6fc3e0", 0.125, 0.1, [0, 1.29, 0.464], flat),
    ball("#d8f3fb", [0.045, 0.03, 0.01], [-0.045, 1.34, 0.515], { sides: 8 }),
  ];
}

function sideTanks(): Part[] {
  return [-1, 1].flatMap((side) => [
    tube(WHITE, 0.1, 0.62, [side * 0.56, 0.95, 0]),
    ball(RED, [0.1, 0.16, 0.1], [side * 0.56, 1.26, 0]),
    tube(DARK, [0.06, 0.09], 0.12, [side * 0.56, 0.59, 0]),
    box(METAL, [0.12, 0.05, 0.08], [side * 0.47, 1.12, 0]),
    hoop(RED, 0.1, 0.03, [side * 0.56, 0.85, 0], { sides: 12 }),
  ]);
}

/** Black and yellow round the edge, so nobody stands there at the wrong moment. */
function pad(): Part[] {
  const { radius, height } = PAD;
  const stripes = 24;
  return [
    tube(DARK, radius - 0.02, height - 0.02, [0, height / 2 - 0.01, 0], { sides: 32 }),
    ...Array.from({ length: stripes }, (_, index) => {
      const angle = (index / stripes) * 2 * Math.PI;
      return box(index % 2 ? YELLOW : "#1b1d21", [0.225, height, 0.13], [Math.sin(angle) * (radius - 0.075), height / 2, Math.cos(angle) * (radius - 0.075)], { turn: [0, angle, 0] });
    }),
    tube("#4b4f57", radius - 0.16, 0.012, [0, height - 0.012, 0], { sides: 32 }),
    hoop("#8d929b", 0.5, 0.03, [0, height - 0.008, 0], { sides: 32 }),
  ];
}

/** Behind it, up to where the nose will come. */
function scaffold(): Part[] {
  const [x, back, front, top] = [0.8, -0.84, -0.56, 2.45];
  const steel = "#b98c2c";
  const floors = [0.95, 1.75];
  return [
    ...[-x, 0, x].flatMap((x) => [back, front].map((z) => rod(steel, BAR / 2, [x, 0, z], [x, top, z], { sides: 6 }))),
    ...[0.5, 1.3, 2.4].flatMap((y) => [back, front].map((z) => rod(steel, BAR / 2.5, [-x, y, z], [x, y, z], { sides: 6 }))),
    ...[-1, 1].map((side) => rod(steel, BAR / 3, [0, 0.95, back], [side * x, 1.75, back], { sides: 6 })),
    ...floors.map((y) => box("#8a6540", [x * 2 + 0.08, 0.04, 0.3], [0, y, (back + front) / 2])),
    ...Array.from({ length: 6 }, (_, index) => rod("#8d949e", 0.012, [0.5, 0.2 + index * 0.28, front + 0.03], [0.72, 0.2 + index * 0.28, front + 0.03], { sides: 5 })),
    // Somebody's paint and lunch.
    tube(RED, 0.06, 0.12, [-0.45, 1.83, -0.7]),
    box("#4f8f8a", [0.18, 0.11, 0.12], [-0.6, 1.03, -0.7]),
  ];
}

const fire = (): Part[] => [
  tube("#ff6a1c", [0.27, 0.02], 1.5, [0, -0.85, 0], { sides: 10 }),
  tube("#ffb52e", [0.21, 0.01], 1.62, [0.02, -0.8, 0.07], { sides: 10 }),
  tube("#fff3c4", [0.13, 0.01], 1.7, [0.03, -0.72, 0.16], { sides: 8 }),
];
