import { Group, MeshStandardMaterial } from "three";
import type { LooseComputer } from "../../simulation/computers.ts";
import { buildComputer } from "./computer.ts";

/** It turns around the middle of its screen. */
const MIDDLE = 0.3;

/** The computers that aren't on their desks: in your arms, in the air, or on their way down to where the last one stood. */
export class LooseComputers {
  readonly object = new Group();
  readonly #dark = new MeshStandardMaterial({ color: "#05070a", roughness: 0.4 });
  readonly #byDesk = new Map<number, Group>();

  show(loose: readonly LooseComputer[]): void {
    for (const [desk, computer] of this.#byDesk) computer.visible = loose.some((one) => one.desk === desk);
    for (const { desk, position, height, facing, tumble } of loose) {
      const computer = this.#byDesk.get(desk) ?? this.#build(desk);
      computer.position.set(position.x, height + MIDDLE, position.z);
      computer.rotation.set(tumble, facing, 0, "YXZ");
    }
  }

  #build(desk: number): Group {
    const model = buildComputer(this.#dark);
    model.position.y = -MIDDLE;
    const computer = new Group().add(model);
    this.#byDesk.set(desk, computer);
    this.object.add(computer);
    return computer;
  }
}
