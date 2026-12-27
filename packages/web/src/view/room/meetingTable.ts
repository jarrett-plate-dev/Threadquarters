import { Group, SpotLight } from "three";
import type { Spot } from "../../simulation/geometry.ts";
import { MEETING_TABLE, meetingTableAt } from "../../simulation/meetingTable.ts";
import { boxMesh, type Box } from "../shared/boxes.ts";
import { easeInOut } from "../shared/easing.ts";
import { makeFocusable } from "../shared/focusable.ts";
import { chairsAt } from "./chairs.ts";

const TOP = "#59351f";
const INLAY = "#7a4d2e";
const METAL = "#1f2125";
const PAPER = "#d8d2c2";
const LAMP = 85;

/** Into the floor, chairs and all. */
const SUNK = -1.25;
const SINKS_IN = 0.55;

/** The big table with everybody's chair, drawn around the middle of the floor. It makes way for the boxing ring, which gets its light. */
export class MeetingTableModel {
  readonly object = new Group();
  readonly #furniture = new Group();
  #isAway = false;
  /** From 0, where it belongs, to 1. */
  #sunk = 0;

  constructor(middle: Spot) {
    const { head, seats } = meetingTableAt(middle);
    this.#furniture.add(boxMesh([...table(), ...papers(seats)]), chairsAt([head, ...seats]));
    makeFocusable(this.#furniture, { on: "meeting" });
    const lamp = new SpotLight("#ffd9a8", LAMP, 8, 0.95, 0.8);
    lamp.position.set(0, 4.4, 0.4);
    lamp.target.position.set(0, 0.6, 0);
    this.object.add(this.#furniture, lamp, lamp.target);
  }

  update(seconds: number, isAway: boolean): void {
    if (isAway !== this.#isAway) {
      this.#isAway = isAway;
      makeFocusable(this.#furniture, isAway ? null : { on: "meeting" });
    }
    this.#sunk = Math.max(0, Math.min(1, this.#sunk + (isAway ? seconds : -seconds) / SINKS_IN));
    this.#furniture.position.y = SUNK * easeInOut(this.#sunk);
    this.#furniture.visible = this.#sunk < 1;
  }
}

function table(): Box[] {
  const { width, depth, height } = MEETING_TABLE;
  const foot = (x: number): Box[] => [
    { size: [0.16, height - 0.1, depth * 0.45], at: [x, (height - 0.1) / 2, 0], color: METAL },
    { size: [0.3, 0.05, depth * 0.7], at: [x, 0.025, 0], color: METAL },
  ];
  return [
    { size: [width, 0.06, depth], at: [0, height - 0.03, 0], color: TOP },
    { size: [width - 0.9, 0.008, 0.5], at: [0, height + 0.002, 0], color: INLAY },
    ...foot(-width / 2 + 0.9),
    ...foot(width / 2 - 0.9),
    // The thing in the middle that everybody talks to when somebody calls in.
    { size: [0.34, 0.045, 0.34], at: [0, height + 0.028, 0], color: METAL },
    { size: [0.12, 0.012, 0.12], at: [0, height + 0.055, 0], color: "#5fbf6a" },
  ];
}

/** A sheet in front of every other chair. */
function papers(seats: Spot[]): Box[] {
  return seats.flatMap(({ x, z, facing }, index): Box[] => {
    if (index % 3 === 1) return [];
    const reach = 0.55;
    return [{ size: [0.21, 0.006, 0.28], at: [x + Math.sin(facing) * reach + 0.06, MEETING_TABLE.height + 0.004, z + Math.cos(facing) * reach], color: PAPER }];
  });
}
