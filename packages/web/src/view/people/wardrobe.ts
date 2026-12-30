import { Mesh, type AnimationClip, type MeshStandardMaterial, type Object3D } from "three";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { GESTURES } from "../../simulation/pose.ts";
import { OutdatedModelError, loadModel } from "../shared/models.ts";
import { CLIPS, isGesture } from "./clips.ts";

const COLLEAGUES = ["marcus", "anna", "daniel", "grace", "victor"];
/** Each has a .glb file. */
export const PEOPLE: readonly string[] = ["you", ...COLLEAGUES];
/** Red is yours alone, so you find yourself from above. */
const YOUR_SHIRT = "#b0392f";
/** No dark red among them: under a desk lamp that is yours. */
const SHIRTS = ["#cbcbc6", "#303a61", "#a99047", "#386139", "#759abc", "#898a8c", "#307575", "#61467c", "#b36c38", "#303031"];
/** What tools/assets/people/bodies.py calls the material that takes a colour. */
const SHIRT_MATERIAL = "Shirt";

export interface Look {
  body: Object3D;
  clips: AnimationClip[];
}

interface Model {
  scene: Object3D;
  clips: AnimationClip[];
}

/** The people there are to be. Hands out whichever body and shirt are least in use, so a desk isn't full of twins. */
export class Wardrobe {
  readonly #you: Model;
  readonly #colleagues: Model[];
  readonly #bodiesInUse = COLLEAGUES.map(() => 0);
  readonly #shirtsInUse = SHIRTS.map(() => 0);

  private constructor(you: Model, colleagues: Model[]) {
    this.#you = you;
    this.#colleagues = colleagues;
  }

  static async open(): Promise<Wardrobe> {
    const [you, ...colleagues] = await Promise.all(PEOPLE.map(load));
    return new Wardrobe(you!, colleagues);
  }

  forYou(): Look {
    return dress(this.#you, YOUR_SHIRT);
  }

  forSomebody(): { look: Look; giveBack: () => void } {
    const body = takeLeastUsed(this.#bodiesInUse);
    const shirt = takeLeastUsed(this.#shirtsInUse);
    const giveBack = () => {
      this.#bodiesInUse[body]!--;
      this.#shirtsInUse[shirt]!--;
    };
    return { look: dress(this.#colleagues[body]!, SHIRTS[shirt]!), giveBack };
  }
}

function takeLeastUsed(inUse: number[]): number {
  const least = inUse.indexOf(Math.min(...inUse));
  inUse[least]!++;
  return least;
}

async function load(name: string): Promise<Model> {
  const { scene, animations } = await loadModel(`/people/${name}.glb`);
  checkClips(name, animations);
  scene.traverse((part) => {
    if (!(part instanceof Mesh)) return;
    part.castShadow = true;
    // Three measures the body in its rest pose, which is not where a seated person is.
    part.frustumCulled = false;
  });
  return { scene, clips: animations };
}

/** The models are built by another program. Better to hear here that they are out of date than to see people freeze. */
function checkClips(name: string, animations: AnimationClip[]): void {
  for (const clip of CLIPS) {
    const animation = animations.find((one) => one.name === clip);
    if (!animation) throw new OutdatedModelError(`${name}.glb has no clip called ${clip}.`);
    if (isGesture(clip) && Math.abs(animation.duration - GESTURES[clip]) > 0.15)
      throw new OutdatedModelError(`"${clip}" takes ${animation.duration.toFixed(1)} s in ${name}.glb and ${GESTURES[clip]} s in pose.ts.`);
  }
}

function dress({ scene, clips }: Model, shirt: string): Look {
  const body = clone(scene);
  body.traverse((part) => {
    if (!(part instanceof Mesh) || (part.material as MeshStandardMaterial).name !== SHIRT_MATERIAL) return;
    part.material = (part.material as MeshStandardMaterial).clone();
    part.material.color.set(shirt);
  });
  return { body, clips };
}
