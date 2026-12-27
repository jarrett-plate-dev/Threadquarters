import { Mesh, PlaneGeometry, type BufferAttribute, type Material } from "three";
import type { Rect } from "../../../simulation/geometry.ts";

/** A piece of floor. Its paint is laid out in metres, from its corner at the back on the left. */
export function floorPlane({ minX, maxX, minZ, maxZ }: Rect, paint: Material): Mesh {
  const [width, depth] = [maxX - minX, maxZ - minZ];
  const plane = new PlaneGeometry(width, depth).rotateX(-Math.PI / 2).translate((minX + maxX) / 2, 0, (minZ + maxZ) / 2);
  const uv = plane.getAttribute("uv") as BufferAttribute;
  for (let corner = 0; corner < uv.count; corner++) uv.setXY(corner, uv.getX(corner) * width, (uv.getY(corner) - 1) * depth);
  const mesh = new Mesh(plane, paint);
  mesh.receiveShadow = true;
  return mesh;
}
