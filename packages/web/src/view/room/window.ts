import { Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, Path, PlaneGeometry, Shape, ShapeGeometry, Vector2 } from "three";
import { ROOM, WINDOW } from "../../simulation/floorPlan.ts";
import { boxMesh, type Box } from "../shared/boxes.ts";
import { cityAtNight } from "./cityAtNight.ts";
import { randomFrom } from "./holeShapes.ts";

const FRAME = "#24262b";
const BAR = 0.07;

/** A window onto the city, until somebody goes through it. */
export class CityWindow {
  readonly object = new Group();
  readonly #x: number;
  /** In front of the glass. They go first. */
  readonly #bars: Mesh;
  readonly #shards: Group;

  constructor({ x, width }: { x: number; width: number }, seed: number) {
    this.#x = x;
    this.object.position.set(x, WINDOW.bottom + WINDOW.height / 2, ROOM.minZ);
    const view = new Mesh(new PlaneGeometry(width, WINDOW.height), new MeshBasicMaterial({ map: cityAtNight(width / WINDOW.height, seed) }));
    view.position.z = 0.012;
    const upright = (part: number): Box => ({ size: [BAR, WINDOW.height, 0.08], at: [part * width, 0, 0.03], color: FRAME });
    const frame = boxMesh([
      { size: [width + BAR, BAR, 0.08], at: [0, WINDOW.height / 2, 0.03], color: FRAME },
      { size: [width + BAR * 2, BAR, 0.2], at: [0, -WINDOW.height / 2, 0.09], color: FRAME },
      upright(-0.5),
      upright(0.5),
    ]);
    this.#bars = boxMesh([upright(-1 / 6), upright(1 / 6)]);
    this.#shards = brokenGlass(width);
    this.object.add(view, frame, this.#bars, this.#shards);
    this.show([]);
  }

  /** `broken` is where the windows without glass are. */
  show(broken: number[]): void {
    const isBroken = broken.includes(this.#x);
    this.#bars.visible = !isBroken;
    this.#shards.visible = isBroken;
  }
}

/** What stays in the frame, and what lies on the floor. */
function brokenGlass(width: number): Group {
  const random = randomFrom(width);
  const [right, top] = [width / 2, WINDOW.height / 2];
  const pane = new Shape([new Vector2(-right, -top), new Vector2(right, -top), new Vector2(right, top), new Vector2(-right, top)]);
  const teeth = 26;
  pane.holes.push(
    new Path(
      Array.from({ length: teeth }, (_, index) => {
        const angle = (index / teeth) * 2 * Math.PI;
        // Every other corner reaches into the opening.
        const part = index % 2 === 0 ? 0.95 : 0.6 + random() * 0.2;
        const [x, y] = [Math.cos(angle), Math.sin(angle)];
        const toEdge = Math.min(right / Math.max(Math.abs(x), 1e-6), top / Math.max(Math.abs(y), 1e-6));
        return new Vector2(x * toEdge * part, y * toEdge * part);
      }),
    ),
  );
  const glass = new MeshStandardMaterial({ color: "#cfe6f2", emissive: "#5d7f92", emissiveIntensity: 0.35, roughness: 0.15, transparent: true, opacity: 0.6 });
  const left = new Mesh(new ShapeGeometry(pane), glass);
  left.position.z = 0.03;
  const splinters = boxMesh(
    Array.from({ length: 16 }, (): Box => ({
      size: [0.04 + random() * 0.1, 0.008, 0.03 + random() * 0.07],
      at: [(random() - 0.5) * width, 0.02 - WINDOW.bottom - top, 0.15 + random() ** 1.5 * 0.9],
      color: "#cfe6f2",
      tilt: (random() - 0.5) * 0.3,
    })),
  );
  return new Group().add(left, splinters);
}
