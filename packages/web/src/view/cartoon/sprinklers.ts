import { BoxGeometry, DynamicDrawUsage, InstancedMesh, Matrix4, MeshBasicMaterial } from "three";
import { GARDEN_FROM, ROOM, WALL_HEIGHT } from "../../simulation/floorPlan.ts";
import { approach } from "../shared/easing.ts";
import { between } from "./bits.ts";

const DROPS = 1900;
const METRES_PER_SECOND = 7;

const DROP = new BoxGeometry(0.012, 0.26, 0.012);
const WATER = new MeshBasicMaterial({ color: "#bcd6ea", transparent: true, opacity: 0.55, depthWrite: false });

/** Water from the ceiling, wherever there is one. */
export class Sprinklers {
  readonly object = new InstancedMesh(DROP, WATER, DROPS);
  readonly #drops = Array.from({ length: DROPS }, () => ({ x: between(ROOM.minX, ROOM.maxX), depth: Math.random(), begin: between(0, WALL_HEIGHT) }));
  #time = 0;
  /** From 0 to 1, because the taps take a moment. */
  #force = 0;

  constructor() {
    this.object.instanceMatrix.setUsage(DynamicDrawUsage);
    this.object.frustumCulled = false;
    this.object.visible = false;
  }

  /** `front` is where the floor ends. */
  update(seconds: number, isRaining: boolean, front: number): void {
    this.#force = approach(this.#force, isRaining ? 1 : 0, 4, seconds);
    this.object.visible = this.#force > 0.02;
    if (!this.object.visible) return;
    this.#time += seconds;
    this.object.count = Math.round(DROPS * this.#force);
    const place = new Matrix4();
    const deep = Math.min(front, GARDEN_FROM) - ROOM.minZ;
    for (let index = 0; index < this.object.count; index++) {
      const { x, depth, begin } = this.#drops[index]!;
      const fallen = (begin + this.#time * METRES_PER_SECOND) % WALL_HEIGHT;
      this.object.setMatrixAt(index, place.makeTranslation(x, WALL_HEIGHT - fallen, ROOM.minZ + depth * deep));
    }
    this.object.instanceMatrix.needsUpdate = true;
  }
}
