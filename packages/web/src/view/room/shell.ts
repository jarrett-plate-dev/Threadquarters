import { Group } from "three";
import type { Look } from "@office/core";
import { ROOM, WINDOWS } from "../../simulation/floorPlan.ts";
import type { Breach } from "../../simulation/walls.ts";
import { easeInOut } from "../shared/easing.ts";
import { breakRoom, garden } from "./looks/extensions.ts";
import { floorPaint } from "./looks/floors.ts";
import { floorPlane } from "./looks/floorPlane.ts";
import { heatUp } from "./looks/lava.ts";
import { Walls } from "./walls.ts";
import { CityWindow } from "./window.ts";

/** How deep the corridor behind the doors is. */
const CORRIDOR = 2;
const SLIDES_IN = 0.9;

export interface ShellNow {
  /** Where the room is open, towards the camera. */
  front: number;
  look: Look;
  breaches: readonly Breach[];
}

/** Floor, walls and windows. The wall on the camera's side is left out, so there the room can grow. */
export class Shell {
  readonly object = new Group();
  readonly #floor = floorPlane({ ...ROOM, minZ: ROOM.minZ - CORRIDOR }, floorPaint(null));
  readonly #walls = new Walls();
  readonly #windows = WINDOWS.map((window, index) => new CityWindow(window, index + 3));
  readonly #extensions = [breakRoom(), garden()];
  /** Null until it is shown for the first time. From then on you see it move. */
  #front: Slide | null = null;

  constructor() {
    this.object.add(this.#floor, this.#walls.object, ...[...this.#windows, ...this.#extensions].map(({ object }) => object));
  }

  show({ front, look, breaches }: ShellNow): void {
    this.#front ??= new Slide(front);
    this.#front.goTo(front);
    this.#floor.material = floorPaint(look.floor);
    this.#walls.show({ front: this.#front.at, paper: look.walls, breaches });
    for (const extension of this.#extensions) extension.reach(this.#front.at);
    const broken = breaches.filter(({ hole }) => hole.shape === "window").map(({ hole }) => hole.along);
    for (const window of this.#windows) window.show(broken);
  }

  update(seconds: number): void {
    this.#front?.update(seconds);
    heatUp(seconds);
  }
}

/** On its way from one place to another. */
class Slide {
  #from: number;
  #to: number;
  #part = 1;

  constructor(at: number) {
    this.#from = this.#to = at;
  }

  get at(): number {
    return this.#from + (this.#to - this.#from) * easeInOut(this.#part);
  }

  goTo(to: number): void {
    if (to === this.#to) return;
    this.#from = this.at;
    this.#to = to;
    this.#part = 0;
  }

  update(seconds: number): void {
    this.#part = Math.min(1, this.#part + seconds / SLIDES_IN);
  }
}
