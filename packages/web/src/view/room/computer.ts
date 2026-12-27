import { Group, Mesh, PlaneGeometry, type Material } from "three";
import { boxMesh } from "../shared/boxes.ts";

const METAL = "#1f2125";

/** A lead's computer, its foot at 0. The lead looks at the camera, so the back of the screen carries a light bar in the same colour. */
export function buildComputer(screenPaint: Material): Group {
  const body = boxMesh([
    { size: [0.68, 0.4, 0.035], at: [0, 0.34, 0], color: METAL },
    { size: [0.05, 0.2, 0.04], at: [0, 0.1, 0.02], color: METAL },
    { size: [0.26, 0.015, 0.18], at: [0, 0.008, 0.02], color: METAL },
  ]);
  const screen = new Mesh(new PlaneGeometry(0.64, 0.36), screenPaint);
  screen.position.set(0, 0.34, -0.02);
  screen.rotation.y = Math.PI;
  const bar = new Mesh(new PlaneGeometry(0.56, 0.035), screenPaint);
  bar.position.set(0, 0.45, 0.02);
  return new Group().add(body, screen, bar);
}
