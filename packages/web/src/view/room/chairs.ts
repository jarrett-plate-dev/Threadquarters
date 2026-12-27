import { InstancedMesh, Matrix4, type BufferGeometry } from "three";
import type { Spot } from "../../simulation/geometry.ts";
import { PAINTED, boxes } from "../shared/boxes.ts";

const METAL = "#1f2125";
const FABRIC = "#39424f";

let chair: BufferGeometry | undefined;

/** An office chair at each of these, in one go. */
export function chairsAt(seats: Spot[]): InstancedMesh {
  chair ??= buildChair();
  const chairs = new InstancedMesh(chair, PAINTED, seats.length);
  seats.forEach(({ x, z, facing }, index) => chairs.setMatrixAt(index, new Matrix4().makeRotationY(facing).setPosition(x, 0, z)));
  chairs.castShadow = chairs.receiveShadow = true;
  return chairs;
}

function buildChair(): BufferGeometry {
  return boxes([
    { size: [0.5, 0.08, 0.48], at: [0, 0.43, 0], color: FABRIC },
    { size: [0.46, 0.5, 0.06], at: [0, 0.76, -0.25], color: FABRIC, tilt: -0.1 },
    { size: [0.05, 0.3, 0.05], at: [0, 0.24, 0], color: METAL },
    { size: [0.56, 0.05, 0.07], at: [0, 0.07, 0], color: METAL },
    { size: [0.07, 0.05, 0.56], at: [0, 0.07, 0], color: METAL },
  ]);
}
