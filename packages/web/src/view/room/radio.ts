import { BoxGeometry, Group, Mesh, MeshStandardMaterial, PointLight, Sprite, Vector3 } from "three";
import { notePaint } from "../cartoon/pictures.ts";
import { boxMesh, type Box } from "../shared/boxes.ts";
import { makeFocusable } from "../shared/focusable.ts";

const WOOD = "#6b3f22";
const DARK_WOOD = "#3c2416";
const CLOTH = "#b79a68";
const BRASS = "#c9a04e";
const TABLE_TOP = 0.56;

const NOTES = 3;
const NOTE_SECONDS = 2.6;
const NOTE_RISES = 1.1;

/** An old one on a little table of its own. Its dial glows and notes come out when it plays. */
export class RadioModel {
  readonly object = new Group();
  readonly #dial = new MeshStandardMaterial({ color: "#2b2418", emissive: "#ffb347", emissiveIntensity: 0 });
  readonly #glow = new PointLight("#ffb347", 0, 2.5);
  readonly #notes = Array.from({ length: NOTES }, (_, index) => new Sprite(notePaint(index)));
  #isPlaying = false;
  #time = 0;

  constructor() {
    const dial = new Mesh(new BoxGeometry(0.2, 0.045, 0.01), this.#dial);
    dial.position.set(0.115, TABLE_TOP + 0.235, 0.126);
    this.#glow.position.set(0.1, TABLE_TOP + 0.25, 0.4);
    this.object.add(boxMesh([...table(), ...cabinet()]), dial, this.#glow, ...this.#notes);
    makeFocusable(this.object, { on: "radio" });
    for (const note of this.#notes) note.visible = false;
  }

  show(isPlaying: boolean): void {
    this.#isPlaying = isPlaying;
    this.#dial.emissiveIntensity = isPlaying ? 1.6 : 0;
    this.#glow.intensity = isPlaying ? 0.8 : 0;
    this.#time = 0;
    for (const note of this.#notes) note.visible = false;
  }

  update(seconds: number): void {
    if (!this.#isPlaying) return;
    this.#time += seconds;
    this.#notes.forEach((note, index) => {
      const passed = this.#time - (index * NOTE_SECONDS) / NOTES;
      note.visible = passed > 0;
      const part = (passed % NOTE_SECONDS) / NOTE_SECONDS;
      const sway = Math.sin(part * 7 + index * 2) * 0.12;
      note.position.copy(new Vector3(-0.05 + sway + part * 0.25, TABLE_TOP + 0.35 + part * NOTE_RISES, 0.05));
      note.scale.setScalar(0.24 + 0.08 * Math.sin(Math.PI * part));
      note.material.opacity = Math.min(1, part * 6, (1 - part) * 2.5);
    });
  }
}

function table(): Box[] {
  const legs = [-0.2, 0.2].flatMap((x) => [-0.12, 0.12].map((z): Box => ({ size: [0.035, TABLE_TOP - 0.03, 0.035], at: [x, (TABLE_TOP - 0.03) / 2, z], color: DARK_WOOD })));
  return [...legs, { size: [0.52, 0.03, 0.34], at: [0, TABLE_TOP - 0.015, 0], color: DARK_WOOD }, { size: [0.4, 0.02, 0.24], at: [0, 0.18, 0], color: DARK_WOOD }];
}

function cabinet(): Box[] {
  const slats = [-0.165, -0.125, -0.085, -0.045].map((x): Box => ({ size: [0.012, 0.2, 0.012], at: [x, TABLE_TOP + 0.15, 0.128], color: WOOD }));
  return [
    { size: [0.48, 0.3, 0.24], at: [0, TABLE_TOP + 0.15, 0], color: WOOD },
    { size: [0.44, 0.02, 0.2], at: [0, TABLE_TOP + 0.31, 0], color: DARK_WOOD },
    { size: [0.19, 0.23, 0.01], at: [-0.115, TABLE_TOP + 0.15, 0.121], color: CLOTH },
    ...slats,
    { size: [0.21, 0.13, 0.006], at: [0.115, TABLE_TOP + 0.105, 0.12], color: DARK_WOOD },
    { size: [0.055, 0.055, 0.035], at: [0.065, TABLE_TOP + 0.1, 0.135], color: BRASS },
    { size: [0.055, 0.055, 0.035], at: [0.165, TABLE_TOP + 0.1, 0.135], color: BRASS },
    { size: [0.008, 0.42, 0.008], at: [0.19, TABLE_TOP + 0.5, -0.09], color: "#aab2bd", tilt: -0.25 },
  ];
}
