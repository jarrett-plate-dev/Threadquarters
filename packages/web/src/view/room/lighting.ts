import { DirectionalLight, Group, HemisphereLight, SpotLight } from "three";
import { CABINETS, LECTERN, ROOM, WHITEBOARD } from "../../simulation/floorPlan.ts";

/** Where the kitchen always stood. */
const KITCHEN_X = 10.6;
/** How much of the room has shadows, from the middle of the picture to the side. Sharp ones, or from far away all of them. */
const SHADOWS_REACH = { sharp: 13, everywhere: 21 };
const FAR = 15.5;
/** The shadows move along in steps, because their edges shimmer whenever they do. */
const STEP = 3;
/** Where it hangs, as seen from the middle of what it lights. Far enough to have everything in front of it. */
const MOON = { x: -10.2, y: 18.7, z: -6 };
/** Above the places where there are no desks with lamps. A little to the back, so they reach what stands between those and the desks. */
const WORK_LAMPS = [
  { x: -11.8, z: 12.6, color: "#ffd9a0" },
  { x: 0, z: 12.4, color: "#ffe2b8" },
  { x: 11.85, z: 12.6, color: "#dcebff" },
];

/** Night outside, warm lamps inside. Desks, tables and lamps bring their own light, because they can move. */
export class Lighting {
  readonly object = new Group();
  readonly #moon = moon();

  constructor() {
    this.object.add(new HemisphereLight("#93a4c2", "#5a4636", 2.1), this.#moon, this.#moon.target);
    this.object.add(...wallWasher(WHITEBOARD.x, WHITEBOARD.bottom + 0.6, 15, 0.8, "#fff0da"));
    this.object.add(...wallWasher(CABINETS.x, 0.9, 14, 0.45, "#ffd6a0"));
    this.object.add(...wallWasher(LECTERN.x, 1, 14, 0.4, "#ffd6a0"));
    this.object.add(...wallWasher(KITCHEN_X, 0.9, 12, 0.6, "#ffd6a0"));
    for (const { x, z, color } of WORK_LAMPS) this.object.add(...workLamp(x, z, color));
  }

  /** The room is too wide for sharp shadows everywhere, so they are where you look. */
  follow({ x, z, from }: { x: number; z: number; from: number }): void {
    const [atX, atZ] = [x, z].map((along) => Math.round(along / STEP) * STEP) as [number, number];
    this.#moon.position.set(atX + MOON.x, MOON.y, atZ + MOON.z);
    this.#moon.target.position.set(atX, 0, atZ);
    const { camera } = this.#moon.shadow;
    const reach = from > FAR ? SHADOWS_REACH.everywhere : SHADOWS_REACH.sharp;
    if (camera.right === reach) return;
    Object.assign(camera, squareOf(reach));
    camera.updateProjectionMatrix();
  }
}

const squareOf = (reach: number) => ({ left: -reach, right: reach, top: reach, bottom: -reach });

/** The one light with shadows. It keeps everybody's feet on the floor. */
function moon(): DirectionalLight {
  const light = new DirectionalLight("#b9c8e6", 1.5);
  light.castShadow = true;
  light.shadow.mapSize.set(2048, 2048);
  light.shadow.radius = 5;
  light.shadow.bias = -0.0003;
  light.shadow.normalBias = 0.03;
  Object.assign(light.shadow.camera, { ...squareOf(SHADOWS_REACH.sharp), near: 1, far: 46 });
  return light;
}

function wallWasher(x: number, height: number, intensity: number, angle: number, color: string): [SpotLight, SpotLight["target"]] {
  const light = new SpotLight(color, intensity, 7, angle, 0.9);
  light.position.set(x, 3.2, ROOM.minZ + 2.4);
  light.target.position.set(x, height, ROOM.minZ);
  return [light, light.target];
}

/** Wide and high, so it lights a whole corner of the room. */
function workLamp(x: number, z: number, color: string): [SpotLight, SpotLight["target"]] {
  const light = new SpotLight(color, 160, 16, 1.08, 1);
  light.position.set(x, 5.6, z);
  light.target.position.set(x, 0, z);
  return [light, light.target];
}
