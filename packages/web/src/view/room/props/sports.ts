import { Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, PlaneGeometry, RepeatWrapping } from "three";
import { ATTACKS } from "../../../simulation/fightMoves.ts";
import { GESTURES, type Pose } from "../../../simulation/pose.ts";
import { paintable } from "../../shared/canvasTexture.ts";
import { STRIDES } from "../../people/clips.ts";
import { isInUse, type Prop } from "./prop.ts";
import { PAINTED_COPIES, ball, box, glowing, hoop, merged, rod, solid, tube, type Part } from "../../shared/shapes.ts";
import { Wobble } from "./wobble.ts";

const DARK = "#25282e";
const METAL = "#50545c";
const STEEL = "#9aa1a8";
const RED = "#b8322a";
const BLUE = "#2f62b0";
const WHITE = "#e6e2d8";

const HOOK = 2.06;

/** How hard each blow pushes, in radians per second: away from the boxer, aside, and up in metres per second. */
const BLOWS = {
  "one-two": { away: 0.5, aside: 0.12, up: 0 },
  "body-hook": { away: 0.45, aside: 0.4, up: 0 },
  uppercut: { away: 0.7, aside: -0.15, up: 1.1 },
} as const;
type Blow = keyof typeof BLOWS;

const isBlow = (pose: Pose | null): pose is Blow => pose !== null && pose in BLOWS;

/** The boxer stands behind it, so its stand is on the side of the camera. */
export function buildPunchingBag(): Prop {
  const bag = solid(merged(hangingBag()));
  const [away, aside, up] = [new Wobble(10, 1.5), new Wobble(10, 1.5), new Wobble(160, 9)];
  let blow: Blow | null = null;
  /** Since it began. */
  let time = 0;

  const land = ({ away: far, aside: sideways, up: high }: (typeof BLOWS)[Blow]) => {
    away.push(far);
    aside.push(sideways * (Math.random() < 0.5 ? -1 : 1));
    up.push(high);
  };
  return {
    object: new Group().add(solid(merged(bagStand())), bag),
    update(seconds, doing) {
      const now = doing.find(isBlow) ?? null;
      if (now !== blow) [blow, time] = [now, 0];
      if (blow) {
        for (const lands of ATTACKS[blow].lands) if (time < lands && time + seconds >= lands) land(BLOWS[blow]);
        time = (time + seconds) % GESTURES[blow];
      }
      bag.rotation.set(-away.update(seconds), 0, aside.update(seconds));
      bag.position.y = HOOK + Math.max(0, up.update(seconds));
    },
  };
}

function bagStand(): Part[] {
  const [x, z] = [0.26, 0.24];
  return [
    box(DARK, [0.6, 0.05, 0.34], [0, 0.025, 0.13]),
    ...[-x, x].flatMap((x) => [
      rod(METAL, 0.025, [x, 0.05, z], [x, HOOK, z]),
      rod(METAL, 0.025, [x, HOOK, z], [0, HOOK + 0.03, 0]),
      // Weights, or it would walk away.
      tube(STEEL, 0.1, 0.05, [x * 0.55, 0.08, 0.17], { sides: 16 }),
      tube(DARK, 0.03, 0.06, [x * 0.55, 0.085, 0.17]),
    ]),
    rod(METAL, 0.025, [-x, HOOK, z], [x, HOOK, z]),
    ball(STEEL, 0.04, [0, HOOK + 0.02, 0], { sides: 8 }),
  ];
}

/** 0 is the hook it hangs on. */
function hangingBag(): Part[] {
  const [radius, top, bottom] = [0.155, 1.66 - HOOK, 0.85 - HOOK];
  const middle = (top + bottom) / 2;
  return [
    ...[0, 1, 2, 3].map((corner) => rod(STEEL, 0.008, [0, 0, 0], [Math.cos((corner * Math.PI) / 2) * radius * 0.85, top, Math.sin((corner * Math.PI) / 2) * radius * 0.85], { sides: 5 })),
    tube(RED, radius, top - bottom, [0, middle, 0], { sides: 16 }),
    tube(DARK, radius + 0.004, 0.07, [0, top - 0.035, 0], { sides: 16 }),
    tube(DARK, radius + 0.004, 0.05, [0, bottom + 0.03, 0], { sides: 16 }),
    tube(WHITE, radius + 0.003, 0.05, [0, middle + 0.05, 0], { sides: 16 }),
    tube("#8f2822", radius - 0.01, 0.01, [0, top + 0.003, 0], { sides: 16 }),
  ];
}

export function buildGymMat(): Prop {
  const [width, depth] = [0.9, 1.9];
  return {
    object: solid(merged([
      box("#2a4f86", [width, 0.024, depth], [0, 0.012, 0]),
      ...[-1, 0, 1].map((third) => box("#3a69ad", [width - 0.08, 0.03, depth / 3 - 0.05], [0, 0.015, (third * (depth - 0.04)) / 3])),
      ...[-1, 1].map((side) => box("#d9b24a", [0.03, 0.0305, depth - 0.1], [side * (width / 2 - 0.09), 0.01525, 0])),
    ])),
  };
}

const BELT = { width: 0.5, from: -0.8, until: 0.46, height: 0.18, stripes: 5 };

/** Whoever runs on it looks at the camera, over the little screen. */
export function buildTreadmill(): Prop {
  const { texture, paint } = paintable(16, 64);
  paint.fillStyle = "#33373e";
  paint.fillRect(0, 0, 16, 64);
  paint.fillStyle = "#6a717b";
  paint.fillRect(0, 0, 16, 14);
  texture.wrapT = RepeatWrapping;
  texture.repeat.y = BELT.stripes;
  const length = BELT.until - BELT.from;
  const belt = new Mesh(new PlaneGeometry(BELT.width, length).rotateX(-Math.PI / 2), new MeshStandardMaterial({ map: texture, roughness: 0.9 }));
  belt.position.set(0, BELT.height, (BELT.from + BELT.until) / 2);
  belt.receiveShadow = true;
  return {
    object: new Group().add(solid(merged(treadmill())), belt, glowing(merged(treadmillScreen()))),
    update(seconds, doing) {
      if (doing.includes("run")) texture.offset.y = (texture.offset.y - ((STRIDES.run ?? 0) * seconds * BELT.stripes) / length) % 1;
    },
  };
}

const PANEL = { y: 1.2, z: 0.7, tilt: -0.75 };

function treadmill(): Part[] {
  const { width, from, until, height } = BELT;
  const side = width / 2 + 0.06;
  return [
    box(DARK, [width + 0.02, height - 0.04, until - from], [0, height / 2 - 0.02, (from + until) / 2]),
    ...[-side, side].map((x) => box(STEEL, [0.12, height + 0.02, 1.5], [x, height / 2 + 0.01, -0.09])),
    ...[-side, side].map((x) => box(DARK, [0.08, 0.01, 1.3], [x, height + 0.025, -0.15])),
    box("#b8322a", [0.78, 0.22, 0.32], [0, 0.13, 0.67]),
    box(DARK, [0.6, 0.02, 0.2], [0, 0.245, 0.67]),
    ...[-0.33, 0.33].flatMap((x) => [rod(METAL, 0.028, [x, 0.2, 0.6], [x, PANEL.y - 0.02, 0.7]), rod(METAL, 0.024, [x, PANEL.y - 0.06, 0.7], [x, PANEL.y - 0.1, 0.3]), rod(DARK, 0.032, [x, PANEL.y - 0.075, 0.48], [x, PANEL.y - 0.1, 0.3])]),
    box(DARK, [0.72, 0.05, 0.2], [0, PANEL.y, PANEL.z], { turn: [PANEL.tilt, 0, 0] }),
    tube("#5fb4e0", 0.035, 0.18, [0.24, PANEL.y + 0.09, 0.76]),
    tube(WHITE, 0.025, 0.04, [0.24, PANEL.y + 0.2, 0.76]),
  ];
}

const treadmillScreen = (): Part[] => [
  box("#5fe08a", [0.26, 0.054, 0.12], [-0.08, PANEL.y + 0.002, PANEL.z], { turn: [PANEL.tilt, 0, 0] }),
  box("#ff5a4a", [0.05, 0.056, 0.05], [0.12, PANEL.y + 0.002, PANEL.z], { turn: [PANEL.tilt, 0, 0] }),
];

const FOOSBALL = { width: 0.6, depth: 1.5, height: 0.9, field: 0.72, rods: 0.84 };
/** From the back to the front, by team. */
const RODS = { red: [-0.6, -0.43, -0.09, 0.26], blue: [-0.26, 0.09, 0.43, 0.6] };
const place = new Matrix4();

export function buildFoosball(): Prop {
  const teams = [
    { rods: playersOnRods(RED, -1, RODS.red.length), at: RODS.red },
    { rods: playersOnRods(BLUE, 1, RODS.blue.length), at: RODS.blue },
  ];
  const ballInPlay = solid(merged([ball("#f4f1e6", 0.022, [0, 0, 0], { sides: 8 })]));
  let time = 0;
  const play = (seconds: number) => {
    time += seconds;
    for (const { rods, at } of teams) {
      for (let index = 0; index < at.length; index++) {
        const z = at[index]!;
        const turned = Math.sin(time * (3.1 + index * 0.6) + z * 9) * 1.5 + Math.sin(time * 0.9 + z * 5) * 2;
        const slid = Math.sin(time * 2.3 + z * 11) * 0.03;
        rods.setMatrixAt(index, place.makeRotationX(turned).setPosition(slid, FOOSBALL.rods, z));
      }
      rods.instanceMatrix.needsUpdate = true;
    }
    ballInPlay.position.set(Math.sin(time * 2.9) * 0.2, FOOSBALL.field + 0.03, Math.sin(time * 1.7 + 1) * 0.6);
  };
  play(0);
  return {
    object: new Group().add(solid(merged(foosballTable())), ...teams.map(({ rods }) => rods), ballInPlay),
    update(seconds, doing) {
      if (isInUse(doing)) play(seconds);
    },
  };
}

function playersOnRods(shirt: string, handleSide: -1 | 1, count: number): InstancedMesh {
  const player = (x: number): Part[] => [box(shirt, [0.05, 0.075, 0.035], [x, 0, 0]), box(DARK, [0.045, 0.05, 0.03], [x, -0.06, 0]), ball("#d9a27c", 0.022, [x, 0.055, 0], { sides: 6 })];
  const rods = new InstancedMesh(
    merged([rod("#c6ced6", 0.008, [-handleSide * 0.33, 0, 0], [handleSide * 0.34, 0, 0], { sides: 6 }), rod(DARK, 0.018, [handleSide * 0.32, 0, 0], [handleSide * 0.37, 0, 0]), ...[-0.17, 0, 0.17].flatMap(player)]),
    PAINTED_COPIES,
    count,
  );
  rods.castShadow = true;
  rods.frustumCulled = false;
  return rods;
}

function foosballTable(): Part[] {
  const { width, depth, height, field } = FOOSBALL;
  const wood = "#7a4d2e";
  const line = "#dfe8dc";
  const wall = 0.04;
  const [x, z] = [width / 2 - wall / 2, depth / 2 - wall / 2];
  return [
    box(wood, [width, 0.2, depth], [0, field - 0.115, 0]),
    ...[-x, x].map((x) => box(wood, [wall, height - field + 0.02, depth], [x, (height + field) / 2 - 0.01, 0])),
    ...[-z, z].map((z) => box(wood, [width, height - field + 0.02, wall], [0, (height + field) / 2 - 0.01, z])),
    box("#3f8a4c", [width - wall * 2, 0.012, depth - wall * 2], [0, field, 0]),
    box(line, [width - wall * 2, 0.002, 0.012], [0, field + 0.007, 0]),
    hoop(line, 0.1, 0.01, [0, field + 0.005, 0], { sides: 18 }),
    ...[-1, 1].flatMap((side) => [
      box(line, [0.28, 0.002, 0.012], [0, field + 0.007, side * 0.52]),
      box(DARK, [0.2, 0.09, 0.02], [0, field + 0.055, side * (depth / 2 - wall)]),
      // The score is kept with beads.
      ...[0, 1, 2, 3, 4].map((bead) => ball(side < 0 ? RED : BLUE, 0.016, [-0.1 + bead * 0.035 + (bead > 2 ? 0.05 : 0), height + 0.022, side * z], { sides: 6 })),
    ]),
    ...[-1, 1].flatMap((sideX) => [-1, 1].map((sideZ) => box("#4a3423", [0.08, 0.62, 0.08], [sideX * (x - 0.03), 0.31, sideZ * (z - 0.05)]))),
  ];
}
