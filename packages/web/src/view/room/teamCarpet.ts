import { Group, Mesh, MeshStandardMaterial, PlaneGeometry } from "three";
import type { GoodId, Half } from "@office/core";
import { ROOM } from "../../simulation/floorPlan.ts";
import type { TeamMark } from "../../shared/teamLook.ts";
import { paintable } from "../shared/canvasTexture.ts";
import { paintCarpet } from "./looks/carpets.ts";

const PIXELS_PER_METRE = 64;
/** From the middle of the room to the wall, and from the way along the back wall to where the desks end. */
const FLOOR = { from: 6.85, to: ROOM.maxX - 0.35, back: -4.8, front: 7.65 };
const WIDTH = FLOOR.to - FLOOR.from;
const DEPTH = FLOOR.front - FLOOR.back;
/** Just above the floorboards. */
const HEIGHT = 0.008;

/** Under the desks of a team, in its colour and with its name woven in. */
export class TeamCarpet {
  readonly object = new Group();
  readonly #painting = paintable(Math.round(WIDTH * PIXELS_PER_METRE), Math.round(DEPTH * PIXELS_PER_METRE));
  #shown = "";

  constructor(half: Half) {
    const carpet = new Mesh(new PlaneGeometry(WIDTH, DEPTH), new MeshStandardMaterial({ map: this.#painting.texture, roughness: 1 }));
    carpet.rotation.x = -Math.PI / 2;
    carpet.receiveShadow = true;
    this.object.add(carpet);
    this.object.position.set(((half === "left" ? -1 : 1) * (FLOOR.from + FLOOR.to)) / 2, HEIGHT, (FLOOR.back + FLOOR.front) / 2);
    this.object.visible = false;
  }

  /** Without a team the boards are bare, unless you bought a carpet. */
  show(mark: TeamMark | null, good: GoodId | null): void {
    this.object.visible = mark !== null || good !== null;
    const now = `${mark?.color} ${mark?.place} ${good}`;
    if (now === this.#shown || !this.object.visible) return;
    this.#shown = now;
    const { paint, texture } = this.#painting;
    paint.save();
    // From here on everything is in metres.
    paint.scale(paint.canvas.width / WIDTH, paint.canvas.height / DEPTH);
    paintCarpet(paint, { width: WIDTH, depth: DEPTH }, mark, good);
    paint.restore();
    texture.needsUpdate = true;
  }
}
