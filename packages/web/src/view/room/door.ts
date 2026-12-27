import { Group, SpotLight } from "three";
import type { Half } from "@office/core";
import { CORRIDORS, DOORS, ROOM } from "../../simulation/floorPlan.ts";
import { boxMesh } from "../shared/boxes.ts";
import { approach } from "../shared/easing.ts";
import { makeFocusable } from "../shared/focusable.ts";
import { DoorSign, SIGN_HEIGHT, type Sign } from "./doorSign.ts";

const WOOD = "#5b3a26";
const FRAME = "#24262b";
const WIDE_OPEN = 1.75;
const HALLWAY_LIGHT = 34;

/** A team's own door, with a sign over it. Opens when somebody walks through, and lets the light of the corridor in. */
export class Door {
  readonly object = new Group();
  readonly #leaf = new Group();
  readonly #sign = new DoorSign();
  readonly #light = new SpotLight("#ffd9a0", 0, 8, 0.55, 0.7);
  #opening = 0;

  constructor(half: Half) {
    const { x, width, height } = DOORS[half];
    const middle = width / 2;
    const frame = boxMesh([
      { size: [0.09, height, 0.28], at: [-middle - 0.03, height / 2, 0], color: FRAME },
      { size: [0.09, height, 0.28], at: [middle + 0.03, height / 2, 0], color: FRAME },
      { size: [width + 0.15, 0.09, 0.28], at: [0, height + 0.03, 0], color: FRAME },
    ]);
    const leaf = boxMesh([
      { size: [width, height, 0.05], at: [middle, height / 2, 0], color: WOOD },
      { size: [width * 0.7, 0.8, 0.07], at: [middle, 1.55, 0], color: "#6b4630" },
      { size: [width * 0.7, 0.75, 0.07], at: [middle, 0.6, 0], color: "#6b4630" },
      { size: [0.13, 0.03, 0.16], at: [width - 0.12, 1.02, 0], color: "#b9a26a" },
    ]);
    this.#leaf.add(leaf);
    this.#leaf.position.x = -middle;
    this.#light.position.set(0, 2.1, CORRIDORS[half].z - ROOM.minZ);
    this.#light.target.position.set(0, 0, 2.4);
    this.#sign.object.position.set(0, height + 0.12 + SIGN_HEIGHT / 2, 0.14);
    this.object.add(frame, this.#leaf, this.#sign.object, this.#light, this.#light.target);
    this.object.position.set(x, 0, ROOM.minZ - 0.08);
  }

  show(sign: Sign): void {
    this.#sign.show(sign);
    makeFocusable(this.object, sign.opens);
  }

  update(seconds: number, isOpen: boolean): void {
    this.#opening = approach(this.#opening, isOpen ? 1 : 0, 6, seconds);
    this.#leaf.rotation.y = -this.#opening * WIDE_OPEN;
    this.#light.intensity = this.#opening * HALLWAY_LIGHT;
  }
}
