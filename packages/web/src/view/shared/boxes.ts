import { BoxGeometry, BufferAttribute, Color, Mesh, MeshStandardMaterial, type BufferGeometry } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

export interface Box {
  size: [width: number, height: number, depth: number];
  /** The middle of the box. */
  at: [x: number, y: number, z: number];
  color: string;
  /** Tilt around x. */
  tilt?: number;
}

/** One shape out of many coloured boxes, so a piece of furniture costs a single draw. */
export function boxes(parts: Box[]): BufferGeometry {
  return mergeGeometries(
    parts.map(({ size, at, color, tilt = 0 }) => {
      const geometry = new BoxGeometry(...size).rotateX(tilt).translate(...at);
      const { r, g, b } = new Color(color);
      const count = geometry.getAttribute("position").count;
      geometry.setAttribute("color", new BufferAttribute(new Float32Array(Array.from({ length: count }, () => [r, g, b]).flat()), 3));
      return geometry;
    }),
  );
}

export const PAINTED = new MeshStandardMaterial({ vertexColors: true, roughness: 0.75 });

export function boxMesh(parts: Box[]): Mesh {
  const mesh = new Mesh(boxes(parts), PAINTED);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}
