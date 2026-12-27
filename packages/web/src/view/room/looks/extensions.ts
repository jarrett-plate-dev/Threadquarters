import { Group, SpotLight, type Mesh } from "three";
import { FARTHEST_FRONT, GARDEN_FROM, ROOM } from "../../../simulation/floorPlan.ts";
import { clamp, type Rect } from "../../../simulation/geometry.ts";
import { floorPlane } from "./floorPlane.ts";
import { fence, meadow, unmown } from "./garden.ts";
import { herringbone } from "./herringbone.ts";

/** Below the fence there is nothing to see. */
const UNDERGROUND = -1.5;

/** A part of the room that you can buy. It slides out from under the floor that was there before. */
interface Extension {
  readonly object: Group;
  /** Follows the open side of the room. */
  reach: (front: number) => void;
}

const partBetween = (minZ: number, maxZ: number): Rect => ({ minX: ROOM.minX, maxX: ROOM.maxX, minZ, maxZ });

export function breakRoom(): Extension {
  const place = partBetween(ROOM.maxZ, GARDEN_FROM);
  return extension(place, 0.004, { color: "#ffd2a0", intensity: 460 }, () => ({ floor: floorPlane(place, herringbone()) }));
}

export function garden(): Extension {
  const place = partBetween(GARDEN_FROM, FARTHEST_FRONT);
  return extension(place, 0.008, { color: "#c3d2f2", intensity: 470 }, () => {
    const floor = floorPlane(place, meadow(place));
    floor.add(unmown(place));
    return { floor, fence: fence(place) };
  });
}

interface Built {
  floor: Mesh;
  /** Comes up beside it. */
  fence?: Mesh;
}

/** Nothing is painted before somebody has bought it. Its lamp is there from the start, or every surface would have to look for its colours again. */
function extension({ minZ, maxZ }: Rect, sunk: number, { color, intensity }: { color: string; intensity: number }, build: () => Built): Extension {
  const object = new Group();
  const lamp = lampOver((minZ + maxZ) / 2, color);
  object.add(lamp, lamp.target);
  let built: Built | null = null;
  return {
    object,
    reach: (front) => {
      const part = clamp((front - minZ) / (maxZ - minZ), 0, 1);
      lamp.intensity = intensity * part;
      if (part > 0 && !built) {
        built = build();
        object.add(...Object.values(built));
      }
      if (!built) return;
      const { floor, fence } = built;
      floor.visible = part > 0;
      floor.position.set(0, part < 1 ? -sunk : 0, (part - 1) * (maxZ - minZ));
      if (fence) fence.position.y = UNDERGROUND * (1 - part);
    },
  };
}

const HIGH = 13;

/** One lamp for all of it, so it hangs high. */
function lampOver(z: number, color: string): SpotLight {
  const lamp = new SpotLight(color, 0, 40, 0.98, 1);
  lamp.position.set(0, HIGH, z);
  lamp.target.position.set(0, 0, z);
  return lamp;
}
