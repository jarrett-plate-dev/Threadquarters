import { BoxGeometry, Group, type Mesh } from "three";
import type { Pose } from "../../../simulation/pose.ts";
import { between } from "../../cartoon/bits.ts";
import { BRIGHT, Flying } from "./flying.ts";
import { ball, glowing, merged, once, pools, shining, type Triple } from "../../shared/shapes.ts";

const SPARK = new BoxGeometry(1, 0.35, 0.35);
const SPARKS_PER_SECOND = 40;
/** The length of the clip "forge". It lands at the beginning. */
const HAMMER_FALLS_EVERY = 1.2;
const SPARKS_PER_BLOW = 9;

const flame = once(() => merged([ball("#eaf6ff", 0.035, [0, 0, 0], { sides: 8 })]));

/** Where sparks fly while somebody melts metal or hits it, and where nothing is to be seen otherwise. */
export class HotSpot {
  readonly object = new Group();
  readonly #flame = glowing(flame());
  readonly #light: Mesh;
  readonly #sparks = new Flying({ shape: SPARK, paint: BRIGHT, count: 26, gravity: 7, tumbles: true, sizeAt: (part) => 1 - part * 0.7, colors: ["#ffb03a", "#ffd873", "#ff8a2b"] });
  #sinceBlow = 0;

  /** `above` is how far it is from the bench, or from the floor. */
  constructor(at: Triple, above: number) {
    this.#light = shining(pools("#3f64a8", 0.45 + above * 0.3, [0, 0.01 - above, 0]));
    this.object.position.set(...at);
    this.object.add(this.#flame, this.#light, this.#sparks.object);
  }

  update(seconds: number, work: Pose | null): void {
    this.#flame.visible = this.#light.visible = work === "weld" && Math.random() > 0.15;
    if (work === "weld") {
      this.#flame.scale.setScalar(between(0.6, 1.25));
      this.#throwSparks(this.#sparks.due(seconds, SPARKS_PER_SECOND));
    }
    this.#sinceBlow = work === "forge" ? this.#sinceBlow + seconds : 0;
    if (this.#sinceBlow > HAMMER_FALLS_EVERY) {
      this.#sinceBlow = 0;
      this.#throwSparks(SPARKS_PER_BLOW);
    }
    this.#sparks.update(seconds);
  }

  #throwSparks(count: number): void {
    for (let left = count; left > 0; left--) this.#sparks.launch(0, 0, 0, between(-1.1, 1.1), between(0.6, 2.4), between(-1.1, 1.1), between(0.03, 0.06), between(0.35, 0.65));
  }
}
