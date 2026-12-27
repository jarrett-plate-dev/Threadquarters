import { CylinderGeometry, Mesh, MeshStandardMaterial, PlaneGeometry, type Object3D } from "three";
import type { Person } from "../../simulation/person.ts";
import { PAINTED, boxes } from "../shared/boxes.ts";
import { merged, turned } from "../shared/shapes.ts";

/** Along x lies what you hold in your fist, with the thumb at the far end. Along y your fingers would point. */
const PAPER = { shape: new PlaneGeometry(0.21, 0.28), material: new MeshStandardMaterial({ color: "#efece2", side: 2, roughness: 0.9 }) };
const MUG = { shape: new CylinderGeometry(0.042, 0.036, 0.1, 14), material: new MeshStandardMaterial({ color: "#d9d2c0", roughness: 0.5 }) };
/** What stands upright in a drawing lies along your fist. */
const UPRIGHT_IN_FIST = [0, 0, -Math.PI / 2] as const;
const NOTE_SHAPE = new PlaneGeometry(0.2, 0.17);
const TOOLS = {
  hammer: boxes([
    { size: [0.34, 0.026, 0.026], at: [0.1, 0, 0], color: "#8a5a34" },
    { size: [0.05, 0.05, 0.14], at: [0.27, 0, 0], color: "#8d9199" },
  ]),
  /** You hold it by its valve. */
  extinguisher: boxes([
    { size: [0.4, 0.14, 0.14], at: [-0.27, 0, 0], color: "#c22a24" },
    { size: [0.1, 0.145, 0.145], at: [-0.24, 0, 0], color: "#efe9db" },
    { size: [0.08, 0.06, 0.06], at: [-0.03, 0, 0], color: "#1f2125" },
    { size: [0.03, 0.2, 0.035], at: [0.02, 0.05, 0], color: "#1f2125" },
  ]),
  saw: boxes([
    { size: [0.13, 0.05, 0.03], at: [0, 0, 0], color: "#b8322a" },
    { size: [0.1, 0.44, 0.008], at: [0.01, 0.26, 0], color: "#c3c8d0" },
    { size: [0.015, 0.44, 0.012], at: [-0.045, 0.26, 0], color: "#7d828b" },
  ]),
  torch: boxes([
    { size: [0.18, 0.045, 0.045], at: [-0.01, 0, 0], color: "#c99a2e" },
    { size: [0.03, 0.16, 0.03], at: [0.08, 0.07, 0], color: "#8d9199" },
    { size: [0.035, 0.04, 0.035], at: [0.08, 0.16, 0], color: "#9fd4ff" },
  ]),
  /** You hold it by its neck, and what is in it is green. */
  flask: merged([
    turned("#3fd07f", [[0.001, 0], [0.075, 0], [0.078, 0.015], [0.045, 0.075], [0.001, 0.075]], [-0.09, 0, 0], { turn: UPRIGHT_IN_FIST }),
    turned("#d3ecf6", [[0.045, 0.075], [0.022, 0.115], [0.022, 0.19], [0.03, 0.2], [0.001, 0.2]], [-0.09, 0, 0], { turn: UPRIGHT_IN_FIST }),
  ]),
  book: boxes([
    { size: [0.24, 0.17, 0.03], at: [0.02, 0.05, 0], color: "#7a2f2b" },
    { size: [0.225, 0.155, 0.034], at: [0.02, 0.056, 0], color: "#efe6d0" },
  ]),
};
type Tool = keyof typeof TOOLS;

export type InHand = Person["inHand"] | Tool | "revolver";

/** What somebody has in their right hand. It hangs on the hand's bone, so it goes wherever the hand goes. */
export class Handful {
  readonly #things = new Map<InHand, Object3D>();
  readonly #notePaint = new MeshStandardMaterial({ side: 2, roughness: 0.9 });

  /** Only you have a `revolver`. */
  constructor(hand: Object3D, revolver: Object3D | null) {
    const note = new Mesh(NOTE_SHAPE, this.#notePaint);
    note.position.set(0, 0.17, 0.02);
    const paper = new Mesh(PAPER.shape, PAPER.material);
    paper.position.set(0, 0.2, 0.02);
    const mug = new Mesh(MUG.shape, MUG.material);
    mug.position.set(0, 0.09, 0.045);
    mug.rotation.z = Math.PI / 2;
    this.#things.set("note", note).set("paper", paper).set("mug", mug);
    for (const name of Object.keys(TOOLS) as Tool[]) {
      const tool = new Mesh(TOOLS[name], PAINTED);
      tool.position.set(0, 0.08, 0.04);
      this.#things.set(name, tool);
    }
    if (revolver) {
      // The barrel points away from your arm, with the sights on top, and the grip lies in your palm.
      revolver.rotation.set(Math.PI, 0, -Math.PI / 2);
      revolver.position.set(0, 0.08, 0.035);
      this.#things.set("revolver", revolver);
    }
    this.show(null, "");
    hand.add(...this.#things.values());
  }

  show(thing: InHand, noteColor: string): void {
    for (const [name, object] of this.#things) object.visible = name === thing;
    if (thing === "note") this.#notePaint.color.set(noteColor);
  }

  dispose(): void {
    this.#notePaint.dispose();
  }
}
