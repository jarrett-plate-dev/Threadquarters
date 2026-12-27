import { Group } from "three";
import { LECTERN } from "../../simulation/floorPlan.ts";
import { boxMesh } from "../shared/boxes.ts";
import { makeFocusable } from "../shared/focusable.ts";

const WOOD = "#5b3a26";
const SLOPE = 0.35;

/** The office log, open on its stand by the door. */
export function buildLogbook(): Group {
  const stand = new Group();
  stand.add(
    boxMesh([
      { size: [0.44, 0.05, 0.36], at: [0, 0.025, 0], color: WOOD },
      { size: [0.12, 1, 0.12], at: [0, 0.52, 0], color: WOOD },
      { size: [0.66, 0.04, 0.48], at: [0, 1.04, 0], color: "#6b4630", tilt: SLOPE },
      { size: [0.66, 0.05, 0.03], at: [0, 0.98, 0.23], color: WOOD, tilt: SLOPE },
      { size: [0.27, 0.05, 0.37], at: [-0.137, 1.085, 0], color: "#ddd5c0", tilt: SLOPE },
      { size: [0.27, 0.05, 0.37], at: [0.137, 1.085, 0], color: "#ddd5c0", tilt: SLOPE },
      { size: [0.57, 0.02, 0.4], at: [0, 1.062, 0], color: "#7a2326", tilt: SLOPE },
      ...[-0.1, -0.04, 0.02, 0.08].flatMap((z) =>
        [-0.137, 0.137].map((x) => ({
          size: [0.2, 0.004, 0.012] as [number, number, number],
          at: [x, 1.112 - z * Math.tan(SLOPE), z] as [number, number, number],
          color: "#6f6a5c",
          tilt: SLOPE,
        })),
      ),
    ]),
  );
  stand.position.set(LECTERN.x, 0, LECTERN.z);
  makeFocusable(stand, { on: "logbook" });
  return stand;
}
