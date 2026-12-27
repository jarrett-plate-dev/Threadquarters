import { MathUtils, PerspectiveCamera, Vector3 } from "three";
import { ROOM_FOCUS, isSameFocus, type Focus } from "../../simulation/focus.ts";
import type { OfficeSimulation } from "../../simulation/officeSimulation.ts";
import { approach, easeInOut } from "../shared/easing.ts";
import { TALLEST_VIEW, viewpointFor, type Viewpoint } from "./viewpoints.ts";

/** How far the camera hangs back, in metres, and how much closer a notch of the wheel takes it. The farthest shows the whole room. */
const ARM = { start: 20, nearest: 5, farthest: 34, perNotch: 1.5 };
const TRAIL_SPEED = 8;
const FLIGHT_SECONDS = 0.9;
/** A wider screen shows more at the sides, not less at the top. */
const USUAL_ASPECT = 16 / 9;

/** Follows you from above, and flies to where you turn your attention. */
export class OfficeCamera {
  readonly camera = new PerspectiveCamera(60, 1, 0.05, 110);
  readonly #simulation: OfficeSimulation;
  #focus: Focus = ROOM_FOCUS;
  #now: Viewpoint;
  /** Where the flight began. */
  #from: Viewpoint;
  #flown = 1;
  #arm = ARM.start;
  #size = { width: 1, height: 1, panel: 0 };

  constructor(simulation: OfficeSimulation) {
    this.#simulation = simulation;
    this.#now = this.#from = viewpointFor(ROOM_FOCUS, simulation, this.#arm, 1);
  }

  /** `panel` is how many pixels of the window a panel covers on the right. */
  resize(width: number, height: number, panel: number): void {
    this.#size = { width, height, panel };
  }

  lookAt(focus: Focus): void {
    if (isSameFocus(focus, this.#focus)) return;
    this.#focus = focus;
    this.#from = this.#now;
    this.#flown = 0;
  }

  /** What is in the middle of the picture, and from how far you look at it. */
  get sight(): { x: number; z: number; from: number } {
    const { position, target } = this.#now;
    return { x: target.x, z: target.z, from: position.distanceTo(target) };
  }

  /** How far back you look from, in metres. */
  get arm(): number {
    return this.#arm;
  }

  set arm(metres: number) {
    this.#arm = MathUtils.clamp(metres, ARM.nearest, ARM.farthest);
  }

  zoom(notches: number): void {
    this.arm += notches * ARM.perNotch;
  }

  update(seconds: number): void {
    const { width, height, panel } = this.#size;
    const aspect = Math.min(width / height, USUAL_ASPECT);
    const goal = viewpointFor(this.#focus, this.#simulation, this.#arm, aspect);
    this.#flown = Math.min(1, this.#flown + seconds / FLIGHT_SECONDS);
    this.#now = this.#flown < 1 ? between(this.#from, goal, easeInOut(this.#flown)) : trail(this.#now, goal, seconds);

    this.camera.position.copy(this.#now.position);
    this.camera.lookAt(this.#now.target);
    this.camera.aspect = width / height;
    const upright = 2 * Math.atan(Math.tan(MathUtils.degToRad(this.#now.width / 2)) / aspect);
    this.camera.fov = Math.min(TALLEST_VIEW, MathUtils.radToDeg(upright));
    // Also updates the projection.
    this.camera.setViewOffset(width, height, (panel / 2) * this.#now.panel, 0, width, height);
  }
}

const between = (a: Viewpoint, b: Viewpoint, part: number): Viewpoint => ({
  position: new Vector3().lerpVectors(a.position, b.position, part),
  target: new Vector3().lerpVectors(a.target, b.target, part),
  width: MathUtils.lerp(a.width, b.width, part),
  panel: MathUtils.lerp(a.panel, b.panel, part),
});

const trail = (now: Viewpoint, goal: Viewpoint, seconds: number): Viewpoint => between(now, goal, 1 - approach(1, 0, TRAIL_SPEED, seconds));
