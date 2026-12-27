import { Group, MathUtils, Mesh, MeshBasicMaterial, PlaneGeometry, PointLight, type Object3D } from "three";
import type { GoodId } from "@office/core";
import { deskAt } from "../../simulation/desk.ts";
import { floorOf } from "../../simulation/furniture.ts";
import type { Spot } from "../../simulation/geometry.ts";
import type { OfficeSimulation } from "../../simulation/officeSimulation.ts";
import { DESK_COUNT, PIECES, deskId } from "../../simulation/pieces.ts";
import { approach } from "../shared/easing.ts";
import { buildFightPoster } from "./fightPoster.ts";
import type { FurnitureShop } from "./furnitureShop.ts";
import { MeetingTableModel } from "./meetingTable.ts";
import { PROPS } from "./props/index.ts";
import type { Prop } from "./props/prop.ts";
import { buildRocket } from "./props/rocket.ts";
import { RadioModel } from "./radio.ts";
import { WorkDesk, type DeskLife } from "./workDesk.ts";

const IN_YOUR_ARMS = 0.14;
const CATCH_UP = 22;
const MIDDLE: Spot = { x: 0, z: 0, facing: 0 };

/** Lamps that are part of a piece, so they move along with it. There are as many as there ever will be, because another one makes every surface think again. */
const LAMPS: Record<string, { at: [number, number, number]; intensity: number }> = {
  "floor-lamp": { at: [0, 1.7, 0], intensity: 7 },
  sideboard: { at: [0, 1.6, 0.7], intensity: 2 },
};

/** Prepares the graphics card for something it hasn't drawn yet. */
export type GetReady = (object: Object3D) => Promise<unknown>;

/** Every piece you can pick up, wherever it stands or wherever you carry it. */
export class Furniture {
  readonly object = new Group();
  readonly #shop: FurnitureShop;
  readonly #getReady: GetReady;
  readonly #pieces = new Map<string, Prop>();
  readonly #desks: WorkDesk[];
  readonly #meetingTable = new MeetingTableModel(MIDDLE);
  readonly #radio = new RadioModel();
  readonly #rocket = buildRocket();
  readonly #landingPlace = new LandingPlace();
  #isFurnished = false;

  constructor(shop: FurnitureShop, getReady: GetReady) {
    this.#shop = shop;
    this.#getReady = getReady;
    this.#desks = Array.from({ length: DESK_COUNT }, () => new WorkDesk(deskAt(MIDDLE), shop));
    const madeHere: [string, Prop][] = [
      ["meeting-table", { object: this.#meetingTable.object }],
      ["fight-poster", { object: buildFightPoster() }],
      ["radio", { object: this.#radio.object }],
      ["rocket", this.#rocket],
      ...this.#desks.map(({ object }, index): [string, Prop] => [deskId(index), { object }]),
    ];
    for (const [id, prop] of madeHere) this.#add(id, prop);
    this.object.add(this.#landingPlace.object);
  }

  showRadio(isPlaying: boolean): void {
    this.#radio.show(isPlaying);
  }

  showDesks(good: GoodId | null): void {
    for (const desk of this.#desks) desk.show(good);
  }

  update(seconds: number, simulation: OfficeSimulation, lifeAt: (desk: number) => DeskLife): void {
    const { layout, carrying, fight, rocket } = simulation;
    for (const [id, spot] of layout.spots) {
      const isNew = !this.#pieces.has(id);
      const piece = this.#pieces.get(id) ?? this.#bringIn(id);
      // At first everything simply stands there. Later you see it go.
      place(piece.object, spot, carrying?.piece === id ? IN_YOUR_ARMS : 0, isNew ? Infinity : seconds);
      const falling = simulation.heightOf(id);
      if (falling > 0) piece.object.position.y = falling;
      piece.update?.(seconds, simulation.doingAt(id));
    }
    this.#isFurnished = true;
    this.#landingPlace.show(carrying);
    this.#desks.forEach((desk, index) => desk.update(seconds, lifeAt(index)));
    this.#meetingTable.update(seconds, fight !== null);
    this.#radio.update(seconds);
    this.#rocket.show(rocket);
  }

  #add(id: string, prop: Prop): Prop {
    // Until it has its place.
    prop.object.position.y = -50;
    this.#pieces.set(id, prop);
    this.object.add(prop.object);
    return prop;
  }

  /** What comes later isn't seen before it can be drawn at once, or the picture would stop for as long as that takes. */
  #bringIn(id: string): Prop {
    const piece = this.#add(id, this.#make(id));
    if (this.#isFurnished) {
      piece.object.visible = false;
      void this.#getReady(piece.object).then(() => (piece.object.visible = true));
    }
    return piece;
  }

  /** What isn't in the furniture shop is made by hand. */
  #make(id: string): Prop {
    const { model } = PIECES[id]!;
    if (model !== null) return { object: furnishing(model, id, this.#shop) };
    const make = PROPS[id.replace(/-\d+$/, "")];
    if (!make) throw new Error(`Nobody knows how to make a "${id}".`);
    return make(id);
  }
}

/** With no end of time it is there at once. */
function place({ position, rotation }: Object3D, { x, z, facing }: Spot, height: number, seconds: number): void {
  const go = (from: number, to: number) => (seconds === Infinity ? to : approach(from, to, CATCH_UP, seconds));
  position.set(go(position.x, x), go(position.y, height), go(position.z, z));
  rotation.y = go(rotation.y, nearestTurn(rotation.y, facing));
}

function furnishing(model: string, id: string, shop: FurnitureShop): Group {
  const piece = new Group().add(shop(model));
  const lamp = LAMPS[id];
  if (lamp) {
    const light = new PointLight("#ffbf7a", lamp.intensity, 6);
    light.position.set(...lamp.at);
    piece.add(light);
  }
  return piece;
}

/** The same direction, counted so that it is less than half a turn away. */
const nearestTurn = (from: number, to: number): number => from + MathUtils.euclideanModulo(to - from + Math.PI, 2 * Math.PI) - Math.PI;

/** The floor under what you carry: green where it can stand, red where it can't. */
class LandingPlace {
  readonly object = new Group();
  readonly #paint = new MeshBasicMaterial({ transparent: true, opacity: 0.45, depthWrite: false });
  readonly #square = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2);

  show(carrying: OfficeSimulation["carrying"]): void {
    const blocks = carrying ? floorOf(carrying.piece, carrying.at) : [];
    while (this.object.children.length < blocks.length) this.object.add(new Mesh(this.#square, this.#paint));
    this.object.children.forEach((square, index) => {
      const block = blocks[index];
      square.visible = block !== undefined;
      if (!block) return;
      square.position.set(block.x, 0.05 + index * 0.001, block.z);
      square.rotation.y = block.facing;
      square.scale.set(block.width + 0.08, 1, block.depth + 0.08);
    });
    this.#paint.color.set(carrying?.fits ? "#5fbf6a" : "#d8433b");
  }
}
