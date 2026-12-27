import { Color, DynamicDrawUsage, Euler, IcosahedronGeometry, InstancedMesh, Matrix4, MeshBasicMaterial, MeshStandardMaterial, Quaternion, Vector3, type BufferGeometry, type Material } from "three";
import { between } from "../../cartoon/bits.ts";

/** Their colours come from `colors`. */
export const BRIGHT = new MeshBasicMaterial({ toneMapped: false });
export const MATT = new MeshStandardMaterial({ roughness: 0.9 });
export const MISTY = new MeshStandardMaterial({ roughness: 1, transparent: true, opacity: 0.3, depthWrite: false });
/** One metre across, before it gets its size. */
export const PUFF = new IcosahedronGeometry(0.5, 1);

interface Kind {
  shape: BufferGeometry;
  paint: Material;
  /** The most there are at the same time. */
  count: number;
  /** Metres per second, each second. Below 0 it goes up. */
  gravity: number;
  /** How big it is on its way, from its first moment (0) to its last (1). */
  sizeAt: (part: number) => number;
  /** Of its speed, each second. */
  drag?: number;
  tumbles?: true;
  /** Handed out in turn. */
  colors: readonly string[];
}

interface Bit {
  at: Vector3;
  speed: Vector3;
  turn: Euler;
  spin: number;
  size: number;
  seconds: number;
  age: number;
}

const GONE = new Matrix4().makeScale(0, 0, 0);
const matrix = new Matrix4();
const turn = new Quaternion();
const scale = new Vector3();

/** Small things that fly for a moment: sparks, bubbles, smoke. One draw, and none while nothing flies. */
export class Flying {
  readonly object: InstancedMesh;
  readonly #kind: Kind;
  readonly #bits: Bit[];
  #next = 0;
  #due = 0;

  constructor(kind: Kind) {
    this.#kind = kind;
    this.object = new InstancedMesh(kind.shape, kind.paint, kind.count);
    this.object.instanceMatrix.setUsage(DynamicDrawUsage);
    this.object.frustumCulled = false;
    this.object.visible = false;
    this.#bits = Array.from({ length: kind.count }, () => ({ at: new Vector3(), speed: new Vector3(), turn: new Euler(), spin: 0, size: 0, seconds: 0, age: 0 }));
    for (let index = 0; index < kind.count; index++) {
      this.object.setMatrixAt(index, GONE);
      this.object.setColorAt(index, new Color(kind.colors[index % kind.colors.length]));
    }
  }

  /** How many it is time for, when so many leave each second. */
  due(seconds: number, perSecond: number): number {
    this.#due += seconds * perSecond;
    const now = Math.floor(this.#due);
    this.#due -= now;
    return now;
  }

  /** When all of them are in the air, the oldest starts again. */
  launch(x: number, y: number, z: number, speedX: number, speedY: number, speedZ: number, size: number, seconds: number): void {
    const bit = this.#bits[this.#next]!;
    this.#next = (this.#next + 1) % this.#bits.length;
    bit.at.set(x, y, z);
    bit.speed.set(speedX, speedY, speedZ);
    if (this.#kind.tumbles) {
      bit.turn.set(between(0, 6), between(0, 6), 0);
      bit.spin = between(-9, 9);
    }
    Object.assign(bit, { size, seconds, age: 0 });
    this.object.visible = true;
  }

  update(seconds: number): void {
    if (!this.object.visible) return;
    const { gravity, drag = 0, sizeAt } = this.#kind;
    const slower = Math.exp(-drag * seconds);
    let flying = 0;
    for (let index = 0; index < this.#bits.length; index++) {
      const bit = this.#bits[index]!;
      if (bit.age >= bit.seconds) continue;
      bit.age += seconds;
      if (bit.age >= bit.seconds) {
        this.object.setMatrixAt(index, GONE);
        continue;
      }
      flying++;
      bit.speed.multiplyScalar(slower).y -= gravity * seconds;
      bit.at.addScaledVector(bit.speed, seconds);
      bit.turn.x += bit.spin * seconds;
      bit.turn.y += bit.spin * 0.6 * seconds;
      this.object.setMatrixAt(index, matrix.compose(bit.at, turn.setFromEuler(bit.turn), scale.setScalar(bit.size * sizeAt(bit.age / bit.seconds))));
    }
    this.object.instanceMatrix.needsUpdate = true;
    this.object.visible = flying > 0;
  }
}
