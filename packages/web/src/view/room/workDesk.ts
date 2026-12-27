import { Color, Group, Mesh, MeshStandardMaterial, PlaneGeometry, SpotLight, type Object3D } from "three";
import type { AgentState, GoodId } from "@office/core";
import { TABLE, type Desk } from "../../simulation/desk.ts";
import { isSameFocus, type Focus } from "../../simulation/focus.ts";
import type { Spot } from "../../simulation/geometry.ts";
import { STATE_COLORS } from "../../shared/stateColors.ts";
import { boxMesh } from "../shared/boxes.ts";
import { approach } from "../shared/easing.ts";
import { makeFocusable } from "../shared/focusable.ts";
import { chairsAt } from "./chairs.ts";
import { buildComputer } from "./computer.ts";
import type { FurnitureShop } from "./furnitureShop.ts";
import { tableFor } from "./looks/tables.ts";

/** An empty desk still gets a little light. Where a whole computer is asleep there is none at all. */
const LAMP = { on: 60, empty: 5, asleep: 0 };
const LAMP_STANDS = -TABLE.width / 2 + 0.3;
/** What the lead's screen shows. One that is free glows a little, so you see that it waits for somebody. */
const SCREENS = { ...STATE_COLORS, yours: "#e8dcc0", free: "#a8843f", off: "#000000" } satisfies Record<AgentState | "yours" | "free" | "off", string>;

export interface DeskLife {
  lamp: keyof typeof LAMP;
  /** Off when no lead sits here, or when their computer is asleep. */
  screen: keyof typeof SCREENS;
  /** What a click on the desk turns to. */
  opens: Focus | null;
  /** For each helper seat, whether somebody works there. */
  helpers: boolean[];
  /** False when you threw it out. */
  hasComputer: boolean;
}

/** One desk with its chairs, its computers and its lamp. The lead's screen shows how things are going. */
export class WorkDesk {
  readonly object = new Group();
  readonly #lamp = new SpotLight("#ffc78c", LAMP.empty, 7, 0.82, 0.85);
  readonly #screen = new MeshStandardMaterial({ color: "#05070a", emissive: "#000000", roughness: 0.4 });
  readonly #computer = buildComputer(this.#screen);
  readonly #laptops: Group[];
  readonly #lampStand: Object3D;
  /** Beside the first one, on a desk that is wide enough. */
  readonly #secondScreen = buildComputer(this.#screen);
  #good: GoodId | null = null;
  #table = tableFor(null);
  #light = LAMP.empty;
  #opens: Focus | null = null;

  /** `drawing` is the desk as it is around the middle of the floor. Whoever moves the furniture puts it in its place. */
  constructor(drawing: Desk, shop: FurnitureShop) {
    this.#laptops = drawing.helperSeats.map(laptop);
    this.#computer.position.set(0, TABLE.height, 0.02);
    this.#secondScreen.position.set(-0.68, TABLE.height, 0.03);
    this.#secondScreen.rotation.y = 0.42;
    this.#secondScreen.scale.setScalar(0.86);
    this.object.add(this.#table, this.#computer, this.#secondScreen, chairsAt([drawing.leadSeat, ...drawing.helperSeats]), ...this.#laptops);

    this.#lampStand = shop("desk-lamp");
    this.#lampStand.position.set(LAMP_STANDS, TABLE.height, -0.28);
    this.#lampStand.rotation.y = 0.9;
    this.#lamp.position.set(0, 3.3, 0.5);
    this.#lamp.target.position.set(0, 0.6, -0.1);
    this.object.add(this.#lampStand, this.#lamp, this.#lamp.target);
  }

  /** Which desk it is. Null for the one the office came with. */
  show(good: GoodId | null): void {
    if (good === this.#good) return;
    this.#good = good;
    this.#table.removeFromParent();
    this.#table = tableFor(good);
    this.object.add(this.#table);
    this.#lampStand.position.x = good === "wide-desks" ? -1.36 : LAMP_STANDS;
    // It brings a lamp of its own.
    this.#lampStand.visible = good !== "boss-desks";
    makeFocusable(this.object, this.#opens);
  }

  update(seconds: number, life: DeskLife): void {
    this.#light = approach(this.#light, LAMP[life.lamp], 3, seconds);
    this.#lamp.intensity = this.#light;
    this.#screen.emissive.lerp(new Color(SCREENS[life.screen]), Math.min(1, 5 * seconds));
    if (!isSameFocus(this.#opens, life.opens)) makeFocusable(this.object, (this.#opens = life.opens));
    this.#computer.visible = life.hasComputer;
    this.#secondScreen.visible = life.hasComputer && this.#good === "wide-desks";
    this.#laptops.forEach((laptop, seat) => (laptop.visible = life.helpers[seat] ?? false));
  }
}

/** On the table in front of a seat, open towards it. */
function laptop({ x, z, facing }: Spot): Group {
  const group = new Group();
  const body = boxMesh([
    { size: [0.33, 0.018, 0.23], at: [0, 0.009, 0], color: "#50545c" },
    { size: [0.33, 0.22, 0.012], at: [0, 0.115, 0.14], color: "#50545c", tilt: 0.25 },
  ]);
  const screen = new Mesh(new PlaneGeometry(0.3, 0.19), new MeshStandardMaterial({ color: "#05070a", emissive: STATE_COLORS.working, emissiveIntensity: 0.8 }));
  screen.position.set(0, 0.115, 0.131);
  screen.rotation.set(-0.25, Math.PI, 0, "YXZ");
  group.add(body, screen);
  const reach = 0.5;
  group.position.set(x + Math.sin(facing) * reach, TABLE.height, z + Math.cos(facing) * reach);
  group.rotation.y = facing;
  return group;
}
