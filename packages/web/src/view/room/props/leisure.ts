import { CylinderGeometry, DoubleSide, Group, Mesh, MeshStandardMaterial, PlaneGeometry } from "three";
import { between } from "../../cartoon/bits.ts";
import { paintable } from "../../shared/canvasTexture.ts";
import { buildAquarium } from "./aquarium.ts";
import { buildArcade } from "./arcade.ts";
import { buildDanceFloor } from "./danceFloor.ts";
import { BRIGHT, Flying, PUFF } from "./flying.ts";
import type { Prop, PropShop } from "./prop.ts";
import { ball, box, glass, merged, rod, solid, star, tube, turned, type Part } from "../../shared/shapes.ts";
import { buildSnackMachine } from "./snackMachine.ts";
import { buildFoosball, buildGymMat, buildPunchingBag, buildTreadmill } from "./sports.ts";
import { buildToolChest } from "./toolChest.ts";

const DARK = "#25282e";
const METAL = "#50545c";
const DARK_WOOD = "#5a3b24";

export const LEISURE: PropShop = {
  "water-cooler": buildWaterCooler,
  "punching-bag": buildPunchingBag,
  "tool-chest": buildToolChest,
  aquarium: buildAquarium,
  "gym-mat": buildGymMat,
  "dance-floor": buildDanceFloor,
  statue: buildStatue,
  treadmill: buildTreadmill,
  arcade: buildArcade,
  "snack-machine": buildSnackMachine,
  foosball: buildFoosball,
  "for-sale": buildForSale,
};

const BOTTLE = { bottom: 0.88, top: 1.29, radius: 0.15 };
const BUBBLES_PER_SECOND = 9;

function buildWaterCooler(): Prop {
  const bubbles = new Flying({ shape: PUFF, paint: BRIGHT, count: 14, gravity: -0.5, sizeAt: (part) => 0.5 + part * 0.5, colors: ["#e6f7ff"] });
  return {
    object: new Group().add(solid(merged(cooler())), glass(merged(bottle())), bubbles.object),
    update(seconds, doing) {
      if (doing.includes("sip"))
        for (let left = bubbles.due(seconds, BUBBLES_PER_SECOND); left > 0; left--) bubbles.launch(between(-0.08, 0.08), BOTTLE.bottom + 0.08, between(-0.06, 0.1), 0, 0.12, 0, between(0.03, 0.06), 0.75);
      bubbles.update(seconds);
    },
  };
}

function cooler(): Part[] {
  const [white, grey] = ["#d3d7d8", "#b4babd"];
  return [
    box(white, [0.32, 0.86, 0.34], [0, 0.44, -0.01]),
    box(grey, [0.34, 0.03, 0.36], [0, 0.86, -0.01]),
    box(DARK, [0.25, 0.2, 0.01], [0, 0.66, 0.163]),
    box(METAL, [0.25, 0.02, 0.05], [0, 0.55, 0.175]),
    box("#d8433b", [0.04, 0.05, 0.04], [-0.06, 0.7, 0.18]),
    box("#4f8fd0", [0.04, 0.05, 0.04], [0.06, 0.7, 0.18]),
    box(grey, [0.26, 0.38, 0.01], [0, 0.27, 0.163]),
    box(METAL, [0.02, 0.08, 0.02], [0.09, 0.34, 0.17]),
    tube(white, [0.09, 0.15], 0.03, [0, 0.885, 0]),
    tube("#e9f2f5", [0.028, 0.022], 0.2, [0.17, 0.72, 0.05], { sides: 8 }),
    // The bottom of the bottle, which is upside down.
    tube("#2f62b0", BOTTLE.radius * 0.92, 0.012, [0, BOTTLE.top - 0.002, 0], { sides: 18 }),
  ];
}

/** In layers, because one of them is too clear to see from far away. */
function bottle(): Part[] {
  const { bottom, top, radius } = BOTTLE;
  return [1, 0.93, 0.86].map((size) => {
    const wide = radius * size;
    return turned("#2f9be8", [[0.05, bottom], [0.06, bottom + 0.03], [wide, bottom + 0.09], [wide, bottom + 0.2], [wide * 0.95, bottom + 0.21], [wide, bottom + 0.22], [wide, top - 0.03], [wide * 0.85, top], [0.001, top]], [0, 0, 0], { sides: 18 });
  });
}

const PLINTH = 0.78;
const PLAQUE = { width: 0.6, height: 0.19, tilt: 0.6 };

/** Who else. */
function buildStatue(): Prop {
  const gold = new MeshStandardMaterial({ vertexColors: true, metalness: 0.45, roughness: 0.32, emissive: "#7a4d08", emissiveIntensity: 0.45, side: DoubleSide });
  const person = new Mesh(merged(boss()), gold);
  person.castShadow = person.receiveShadow = true;
  person.position.y = PLINTH;

  const { texture, paint } = paintable(256, 80);
  paint.fillStyle = "#c9a04e";
  paint.fillRect(0, 0, 256, 80);
  paint.strokeStyle = paint.fillStyle = "#3c2416";
  paint.lineWidth = 5;
  paint.strokeRect(7, 7, 242, 66);
  paint.textAlign = "center";
  paint.font = '600 58px "Barlow Condensed"';
  paint.fillText("THE BOSS", 128, 60);
  const plaque = new Mesh(new PlaneGeometry(PLAQUE.width, PLAQUE.height), new MeshStandardMaterial({ map: texture, emissiveMap: texture, emissive: "#ffffff", emissiveIntensity: 0.25, roughness: 0.5 }));
  plaque.position.set(0, 0.366, 0.385);
  plaque.rotation.x = -PLAQUE.tilt;
  return { object: new Group().add(solid(merged(plinth())), person, plaque) };
}

function plinth(): Part[] {
  const [stone, light] = ["#8f8a80", "#a39d91"];
  return [
    box("#77736b", [0.9, 0.12, 0.9], [0, 0.06, 0]),
    box(stone, [0.8, 0.06, 0.8], [0, 0.15, 0]),
    box(light, [0.64, 0.5, 0.64], [0, 0.43, 0]),
    box(stone, [0.74, 0.05, 0.74], [0, 0.69, 0]),
    box(light, [0.8, 0.07, 0.8], [0, PLINTH - 0.035, 0]),
    box(stone, [PLAQUE.width + 0.06, PLAQUE.height + 0.04, 0.05], [0, 0.35, 0.36], { turn: [-PLAQUE.tilt, 0, 0] }),
  ];
}

/** One fist in the air, the other on the hip. 0 is the top of the plinth. */
function boss(): Part[] {
  const [bright, shade, shiny] = ["#f2c14b", "#d69a2c", "#fff0b0"];
  return [
    ...[-1, 1].flatMap((side) => [
      rod(bright, 0.075, [side * 0.18, 0.05, side * 0.05], [side * 0.08, 0.6, 0], { sides: 9 }),
      tube(shade, [0.085, 0.09], 0.2, [side * 0.165, 0.13, side * 0.045], { sides: 9 }),
      box(shade, [0.12, 0.07, 0.24], [side * 0.18, 0.035, side * 0.05 + 0.04]),
      ball(bright, 0.085, [side * 0.24, 1, 0], { sides: 9 }),
    ]),
    tube(shade, 0.15, 0.13, [0, 0.62, 0]),
    tube(shiny, 0.155, 0.04, [0, 0.69, 0]),
    tube(bright, [0.235, 0.145], 0.36, [0, 0.87, 0]),
    star(shiny, 0.095, [0, 0.93, 0.215], { turn: [-0.2, 0, 0] }),
    // The head, with a lot of hair.
    tube(bright, 0.06, 0.1, [0, 1.08, 0]),
    ball(bright, [0.115, 0.135, 0.12], [0, 1.2, 0.01]),
    ball(shade, [0.125, 0.09, 0.13], [0, 1.28, -0.02]),
    ball(shade, [0.05, 0.03, 0.04], [0.05, 1.33, 0.08], { sides: 7 }),
    // The arm in the air.
    rod(bright, 0.06, [-0.24, 1, 0], [-0.34, 1.24, 0.04]),
    rod(bright, 0.052, [-0.34, 1.24, 0.04], [-0.29, 1.43, 0.07]),
    ball(shade, 0.075, [-0.285, 1.46, 0.075], { sides: 8 }),
    // The one on the hip.
    rod(bright, 0.06, [0.24, 1, 0], [0.4, 0.82, 0.02]),
    rod(bright, 0.052, [0.4, 0.82, 0.02], [0.2, 0.68, 0.09]),
    ball(shade, 0.065, [0.18, 0.67, 0.1], { sides: 8 }),
    // The cape.
    { color: shade, shape: new CylinderGeometry(0.15, 0.36, 0.88, 7, 1, true, Math.PI * 0.62, Math.PI * 0.76).translate(0.02, 0.72, -0.02) },
    tube(shade, [0.14, 0.2], 0.06, [0, 1.06, -0.02], { sides: 10 }),
  ];
}

const SIGN = { width: 1.16, height: 0.78, middle: 1.14, tilt: 0.3 };

function buildForSale(): Prop {
  const { width, height, middle, tilt } = SIGN;
  const { texture, paint } = paintable(580, 390);
  paint.fillStyle = "#f4ecd8";
  paint.fillRect(0, 0, 580, 390);
  paint.strokeStyle = paint.fillStyle = "#b8302a";
  paint.fillRect(0, 0, 580, 232);
  paint.lineWidth = 14;
  paint.strokeRect(7, 7, 566, 376);
  paint.textAlign = "center";
  paint.fillStyle = "#fffbe8";
  paint.font = '600 200px "Barlow Condensed"';
  paint.fillText("FOR SALE", 290, 188, 520);
  paint.fillStyle = "#2b2f36";
  paint.font = '600 68px "Barlow Condensed"';
  paint.fillText("More office.", 290, 297);
  paint.font = '500 60px "Barlow Condensed"';
  paint.fillText("Ask at the till.", 290, 358);
  const face = new Mesh(new PlaneGeometry(width, height), new MeshStandardMaterial({ map: texture, emissiveMap: texture, emissive: "#ffffff", emissiveIntensity: 0.3, roughness: 0.8 }));
  face.position.z = 0.022;
  const board = new Group().add(solid(merged(signBoard())), face);
  board.position.set(0, middle, 0.018);
  board.rotation.x = -tilt;
  return { object: new Group().add(solid(merged(signPosts())), board) };
}

/** With a roof and a chimney, because that is what is for sale. */
function signBoard(): Part[] {
  const { width, height } = SIGN;
  const slope = 0.3;
  const tiles = "#8a2f28";
  return [
    box(DARK_WOOD, [width + 0.06, height + 0.06, 0.035], [0, 0, 0]),
    ...[-1, 1].map((side) => box(tiles, [0.68, 0.05, 0.09], [side * 0.31, height / 2 + 0.13, 0.01], { turn: [0, 0, -side * slope] })),
    box(tiles, [0.09, 0.16, 0.07], [0.36, height / 2 + 0.2, 0]),
  ];
}

const signPosts = (): Part[] =>
  [-0.42, 0.42].flatMap((x) => [
    box(DARK_WOOD, [0.07, 1.1, 0.06], [x, 0.55, -0.05]),
    box(DARK_WOOD, [0.09, 0.06, 0.38], [x, 0.03, 0]),
    rod(DARK_WOOD, 0.02, [x, 0.06, -0.17], [x, 0.5, -0.05], { sides: 5 }),
  ]);
