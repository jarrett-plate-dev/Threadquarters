import { BoxGeometry, CylinderGeometry, DoubleSide, Euler, InstancedMesh, Matrix4, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, Quaternion, TubeGeometry, Curve, Vector3, type BufferGeometry, type Material } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { Act } from "./acts.ts";

export const between = (from: number, to: number): number => from + Math.random() * (to - from);

const GRAVITY = 9.8;
const FLOOR = 0.04;

interface Handfuls {
  shape: BufferGeometry;
  paint: Material;
  count: number;
  seconds: number;
  /** From the smallest to the biggest, in metres. */
  size: [number, number];
  /** Most of them go this way. */
  push: Vector3;
  /** How hard they fly apart, in metres per second. */
  burst: number;
  /** 1 falls like a stone. Paper falls slower. */
  weight?: number;
}

/** Bits that fly around and come down. */
function scatter(at: Vector3, { shape, paint, count, seconds, size, push, burst, weight = 1 }: Handfuls): Act {
  const bits = new InstancedMesh(shape, paint, count);
  bits.castShadow = true;
  bits.frustumCulled = false;
  const flights = Array.from({ length: count }, () => ({
    from: at.clone().add(new Vector3(between(-0.35, 0.35), between(-0.6, 0.7), between(-0.35, 0.35))),
    speed: new Vector3(between(-burst, burst), between(burst / 4, burst * 2), between(-burst, burst)).addScaledVector(push, between(0.5, 3)),
    turn: new Euler(between(-9, 9), between(-9, 9), between(-9, 9)),
    size: between(...size),
  }));
  const play = (part: number) => {
    const time = part * seconds;
    flights.forEach(({ from, speed, turn, size }, index) => {
      const position = from.clone().addScaledVector(speed, time);
      const fallen = position.y - (GRAVITY * weight * time * time) / 2;
      const lies = fallen < FLOOR;
      position.y = Math.max(FLOOR, fallen);
      const turned = lies ? 0.2 : time;
      const turns = new Quaternion().setFromEuler(new Euler(turn.x * turned, turn.y * turned, turn.z * turned));
      bits.setMatrixAt(index, new Matrix4().compose(position, turns, new Vector3().setScalar(size * Math.min(1, (1 - part) * 4))));
    });
    bits.instanceMatrix.needsUpdate = true;
  };
  play(0);
  return { object: bits, seconds, play, strike: () => { bits.dispose(); paint.dispose(); } };
}

const NOWHERE = new Vector3();
const CHUNK = new BoxGeometry(1, 0.7, 0.85);
const SPARK = new BoxGeometry(1, 0.16, 0.16);
const SNIPPET = new PlaneGeometry(1, 0.6);
const UPWARDS = new Vector3(0, 0.9, 0);
const CONFETTI = ["#e33b2e", "#ffd24a", "#3fb5a3", "#4f86d9", "#efe9db"];

/** Pieces of wall, wood or glass. */
export const chunks = (at: Vector3, color: string, count: number, push: Vector3 = NOWHERE): Act =>
  scatter(at, { shape: CHUNK, paint: new MeshStandardMaterial({ color, roughness: 0.8 }), count, push, seconds: 1.5, size: [0.05, 0.15], burst: 2 });

export const sparks = (at: Vector3, count: number): Act =>
  scatter(at, { shape: SPARK, paint: new MeshBasicMaterial({ color: "#ffe08a", toneMapped: false }), count, push: NOWHERE, seconds: 0.55, size: [0.06, 0.16], burst: 3.2 });

/** For whoever was right. */
export const confetti = (at: Vector3): Act[] =>
  CONFETTI.map((color) =>
    scatter(at, {
      shape: SNIPPET, paint: new MeshBasicMaterial({ color, side: DoubleSide, toneMapped: false }), count: 22, push: UPWARDS, seconds: between(2.8, 3.8), size: [0.09, 0.16], burst: 1.5, weight: 0.18,
    }),
  );

/** What turns out to be inside an agent. */
export function robotParts(at: Vector3): Act[] {
  const metal = (color: string) => new MeshStandardMaterial({ color, roughness: 0.35, emissive: color, emissiveIntensity: 0.12 });
  const some = { push: NOWHERE, seconds: 1.8, burst: 2.6 };
  return [
    scatter(at, { ...some, shape: BOLT, paint: metal("#aab2bd"), count: 16, size: [0.09, 0.15] }),
    scatter(at, { ...some, shape: COG, paint: metal("#d9a441"), count: 7, size: [0.13, 0.24] }),
    scatter(at, { ...some, shape: SPRING, paint: metal("#c9d2dc"), count: 6, size: [0.16, 0.26] }),
  ];
}

const BOLT = merged(new CylinderGeometry(0.5, 0.5, 0.35, 6).translate(0, 0.5, 0), new CylinderGeometry(0.22, 0.22, 0.9, 8).translate(0, -0.1, 0));
const COG = merged(new CylinderGeometry(0.38, 0.38, 0.18, 12), ...[0, 1, 2, 3].map((tooth) => new BoxGeometry(1, 0.18, 0.2).rotateY((tooth * Math.PI) / 4)));

class Coil extends Curve<Vector3> {
  override getPoint(part: number): Vector3 {
    const angle = part * 5 * 2 * Math.PI;
    return new Vector3(Math.cos(angle) * 0.28, part - 0.5, Math.sin(angle) * 0.28);
  }
}
const SPRING = new TubeGeometry(new Coil(), 60, 0.05, 5);

function merged(...shapes: BufferGeometry[]): BufferGeometry {
  return mergeGeometries(shapes);
}
