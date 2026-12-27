import { Group } from "three";
import { CABINETS, FILING_SPOTS } from "../../simulation/floorPlan.ts";
import { boxMesh, type Box } from "../shared/boxes.ts";
import { approach } from "../shared/easing.ts";
import { makeFocusable } from "../shared/focusable.ts";

const BODY = "#4d5a56";
const FRONT = "#5e6c67";
const HANDLE = "#b7b2a4";
const DRAWERS = 3;
const DRAWER_HEIGHT = CABINETS.height / DRAWERS;
const PULLED_OUT = 0.42;
const MOST_FOLDERS = 14;
/** What lies in the drawers of the people who file things. Yours shows how much is waiting. */
const OLD_FOLDERS = 9;

const columnAt = (column: number) => (column - (CABINETS.count - 1) / 2) * CABINETS.width;

/**
 * Where recommendations are kept. The top middle drawer slides open when you look inside, the
 * bottom ones when somebody files something.
 */
export class FilingCabinet {
  readonly object = new Group();
  readonly #yours = new Drawer(Math.floor(CABINETS.count / 2), DRAWERS - 1);
  /** In the order of FILING_SPOTS. */
  readonly #theirs = FILING_SPOTS.map(({ x }) => new Drawer(Math.round((x - CABINETS.x) / CABINETS.width + (CABINETS.count - 1) / 2), 0));

  constructor() {
    const { count, width, depth, height, x, z } = CABINETS;
    const drawers = [this.#yours, ...this.#theirs];
    const fixed: Box[] = [];
    for (let column = 0; column < count; column++) {
      fixed.push({ size: [width - 0.01, height, depth], at: [columnAt(column), height / 2, 0], color: BODY });
      for (let row = 0; row < DRAWERS; row++) if (!drawers.some((drawer) => drawer.isAt(column, row))) fixed.push(...frontAt(column, row));
    }
    this.#theirs.forEach((drawer) => drawer.fill(OLD_FOLDERS));
    this.object.add(boxMesh(fixed), ...drawers.map((drawer) => drawer.object));
    this.object.position.set(x, 0, z);
    makeFocusable(this.object, { on: "cabinet" });
  }

  show(count: number): void {
    this.#yours.fill(count);
  }

  update(seconds: number, isYoursOpen: boolean, areTheirsOpen: boolean[]): void {
    this.#yours.update(seconds, isYoursOpen);
    this.#theirs.forEach((drawer, index) => drawer.update(seconds, areTheirsOpen[index]!));
  }
}

class Drawer {
  readonly object = new Group();
  readonly #column: number;
  readonly #row: number;
  readonly #folders: Group;

  constructor(column: number, row: number) {
    this.#column = column;
    this.#row = row;
    const { width, depth } = CABINETS;
    const floor = DRAWER_HEIGHT * row + 0.04;
    const x = columnAt(column);
    this.#folders = folders(width - 0.1, floor);
    this.#folders.position.x = x;
    this.object.add(
      boxMesh([
        ...frontAt(column, row),
        { size: [width - 0.05, 0.02, depth - 0.06], at: [x, floor, 0], color: BODY },
        { size: [0.015, 0.2, depth - 0.06], at: [x - width / 2 + 0.03, floor + 0.1, 0], color: BODY },
        { size: [0.015, 0.2, depth - 0.06], at: [x + width / 2 - 0.03, floor + 0.1, 0], color: BODY },
      ]),
      this.#folders,
    );
  }

  isAt(column: number, row: number): boolean {
    return column === this.#column && row === this.#row;
  }

  fill(count: number): void {
    this.#folders.children.forEach((folder, index) => (folder.visible = index < count));
  }

  update(seconds: number, isOpen: boolean): void {
    this.object.position.z = approach(this.object.position.z, isOpen ? PULLED_OUT : 0, 5, seconds);
    // Closed, the drawer's inside would poke through the cabinet's top edge.
    this.#folders.visible = this.object.position.z > 0.02;
  }
}

function frontAt(column: number, row: number): Box[] {
  const { width, depth } = CABINETS;
  const x = columnAt(column);
  const y = DRAWER_HEIGHT * (row + 0.5);
  return [
    { size: [width - 0.03, DRAWER_HEIGHT - 0.03, 0.03], at: [x, y, depth / 2 + 0.01], color: FRONT },
    { size: [0.16, 0.025, 0.04], at: [x, y + 0.06, depth / 2 + 0.04], color: HANDLE },
    { size: [0.12, 0.06, 0.01], at: [x, y + 0.14, depth / 2 + 0.03], color: "#d8d2c2" },
  ];
}

function folders(width: number, y: number): Group {
  const all = new Group();
  const colors = ["#c9a45c", "#b98f4a", "#d5b775"];
  for (let index = 0; index < MOST_FOLDERS; index++) {
    all.add(boxMesh([{ size: [width, 0.32, 0.012], at: [0, y + 0.18, 0.24 - index * 0.032], color: colors[index % colors.length]!, tilt: -0.12 }]));
  }
  return all;
}
