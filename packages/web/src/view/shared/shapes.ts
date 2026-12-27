import {
  AdditiveBlending, BoxGeometry, BufferAttribute, BufferGeometry, Color, CylinderGeometry, ExtrudeGeometry, IcosahedronGeometry, LatheGeometry, Mesh, MeshBasicMaterial, MeshStandardMaterial, Quaternion, Shape, SphereGeometry, TorusGeometry, Vector2, Vector3,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { PAINTED } from "./boxes.ts";

export type Triple = readonly [x: number, y: number, z: number];

/** One coloured shape, to be merged with others: `boxes` for things that aren't square. */
export interface Part {
  shape: BufferGeometry;
  color: string;
}

interface Form {
  /** First around x, then around y, then around z. */
  turn?: Triple;
  /** Fewer make it more angular. */
  sides?: number;
}

const UPRIGHT: Triple = [0, 0, 0];

function part(color: string, shape: BufferGeometry, [x, y, z]: Triple, [tilt, turn, roll]: Triple = UPRIGHT): Part {
  return { color, shape: shape.rotateX(tilt).rotateY(turn).rotateZ(roll).translate(x, y, z) };
}

/** Everywhere below, `at` is the middle. */
export const box = (color: string, [width, height, depth]: Triple, at: Triple, { turn }: Form = {}): Part => part(color, new BoxGeometry(width, height, depth), at, turn);

/** With two radiuses it is narrower at one end, or a cone when one of them is 0. */
export function tube(color: string, radius: number | readonly [top: number, bottom: number], height: number, at: Triple, { turn, sides = 12 }: Form = {}): Part {
  const [top, bottom] = typeof radius === "number" ? [radius, radius] : radius;
  return part(color, new CylinderGeometry(top, bottom, height, sides), at, turn);
}

export const ball = (color: string, radius: number | Triple, at: Triple, { turn, sides = 12 }: Form = {}): Part =>
  part(color, new SphereGeometry(1, sides, Math.ceil(sides * 0.6)).scale(...stretched(radius)), at, turn);

/** With flat sides: a stone, or a tuft of leaves. */
export const lump = (color: string, radius: number | Triple, at: Triple, { turn }: Form = {}): Part =>
  part(color, new IcosahedronGeometry(1, 0).scale(...stretched(radius)), at, turn);

/** With five points, and its face to you. */
export function star(color: string, radius: number, at: Triple, { turn }: Form = {}): Part {
  const outline = new Shape(Array.from({ length: 10 }, (_, corner) => {
    const [angle, reach] = [(corner / 10) * 2 * Math.PI, corner % 2 === 0 ? radius : radius * 0.45];
    return new Vector2(Math.sin(angle) * reach, Math.cos(angle) * reach);
  }));
  return part(color, new ExtrudeGeometry(outline, { depth: 0.02, bevelEnabled: false }), at, turn);
}

/** Lies flat. */
export const hoop = (color: string, radius: number, thickness: number, at: Triple, { turn, sides = 20 }: Form = {}): Part =>
  part(color, new TorusGeometry(radius, thickness / 2, 6, sides).rotateX(Math.PI / 2), at, turn);

/** Turned on a lathe. The outline goes from the bottom up. */
export const turned = (color: string, outline: readonly (readonly [radius: number, height: number])[], at: Triple, { turn, sides = 14 }: Form = {}): Part =>
  part(color, new LatheGeometry(outline.map(([radius, height]) => new Vector2(radius, height)), sides), at, turn);

const UP = new Vector3(0, 1, 0);

/** From one point to another. */
export const rod = (color: string, radius: number, from: Triple, to: Triple, { sides = 8 }: Form = {}): Part => between(color, from, to, (length) => new CylinderGeometry(radius, radius, length, sides));

/** The same, but square. */
export const beam = (color: string, thickness: number, from: Triple, to: Triple): Part => between(color, from, to, (length) => new BoxGeometry(thickness, length, thickness));

function between(color: string, from: Triple, to: Triple, upright: (length: number) => BufferGeometry): Part {
  const [start, end] = [new Vector3(...from), new Vector3(...to)];
  const along = end.clone().sub(start);
  const shape = upright(along.length()).applyQuaternion(new Quaternion().setFromUnitVectors(UP, along.normalize()));
  return { color, shape: shape.translate(...start.lerp(end, 0.5).toArray()) };
}

function stretched(radius: number | Triple): Triple {
  return typeof radius === "number" ? [radius, radius, radius] : radius;
}

/** The same thing once more, somewhere else. */
export const placed = (parts: readonly Part[], [x, y, z]: Triple, facing = 0): Part[] =>
  parts.map(({ shape, color }) => ({ color, shape: shape.clone().rotateY(facing).translate(x, y, z) }));

/** One shape out of many, which costs a single draw. */
export function merged(parts: readonly Part[]): BufferGeometry {
  return mergeGeometries(
    parts.map(({ shape, color }) => {
      const loose = shape.index ? shape.toNonIndexed() : shape;
      loose.deleteAttribute("uv");
      const { r, g, b } = new Color(color);
      const count = loose.getAttribute("position").count;
      return loose.setAttribute("color", new BufferAttribute(new Float32Array(Array.from({ length: count }, () => [r, g, b]).flat()), 3));
    }),
  );
}

/** Shines by itself, but lights up nothing else. */
const GLOWING = new MeshBasicMaterial({ vertexColors: true, toneMapped: false });
/** For an InstancedMesh. One material for both kinds would look for its program again each time they take turns. */
export const PAINTED_COPIES = PAINTED.clone();
export const GLOWING_COPIES = GLOWING.clone();
const GLASS = new MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.28, roughness: 0.08, depthWrite: false });
const SHINE = new MeshBasicMaterial({ vertexColors: true, transparent: true, blending: AdditiveBlending, depthWrite: false, toneMapped: false });

export function solid(shape: BufferGeometry): Mesh {
  const mesh = new Mesh(shape, PAINTED);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

export const glowing = (shape: BufferGeometry): Mesh => new Mesh(shape, GLOWING);
export const glass = (shape: BufferGeometry): Mesh => new Mesh(shape, GLASS);

/** What a lamp would throw on the floor or on a table. A real one would cost every surface in the room. */
export const shining = (shape: BufferGeometry): Mesh => new Mesh(shape, SHINE);

const RINGS = [1, 0.85, 0.7, 0.55, 0.4, 0.25, 0.12, 0].map((ring) => new Vector2(ring, 0));

/** Round spots of light, for `shining`. Bright in the middle, and nothing at the edge. */
export function pools(color: string, radius: number, ...middles: Triple[]): BufferGeometry {
  const { r, g, b } = new Color(color);
  return mergeGeometries(
    middles.map((middle) => {
      const shape = new LatheGeometry(RINGS, 24);
      const corners = shape.getAttribute("position");
      const colors = new Float32Array(corners.count * 3);
      for (let corner = 0; corner < corners.count; corner++) {
        const light = (1 - Math.min(1, Math.hypot(corners.getX(corner), corners.getZ(corner)))) ** 3;
        colors.set([r * light, g * light, b * light], corner * 3);
      }
      return shape.setAttribute("color", new BufferAttribute(colors, 3)).scale(radius, 1, radius).translate(...middle);
    }),
  );
}

/** Made when the first copy needs it, and shared by all of them. */
export function once<T>(make: () => T): () => T {
  let made: T | undefined;
  return () => (made ??= make());
}
