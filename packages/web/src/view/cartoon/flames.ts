import { Group, PointLight, Sprite } from "three";
import { TABLE, type Desk } from "../../simulation/desk.ts";
import { distance, placedAt, type Point } from "../../simulation/geometry.ts";
import { between } from "./bits.ts";
import { flamePaint, smokePaint } from "./pictures.ts";

const TONGUES = 18;
const CLOUDS = 6;
/** Always there, but dark: another lamp in the room would make every surface look for its colours again. */
const GLOWS = 2;
const GLOW = 16;

interface Bit {
  sprite: Sprite;
  /** Across and along the desk. */
  x: number;
  z: number;
  size: number;
  /** How long it takes on its way up, and where on the way it began. */
  seconds: number;
  offset: number;
}

interface Burning {
  at: Point;
  heat: number;
}

/** Fire on the desks. Each flame is a cut-out that rises, sways and shrinks. */
export class Flames {
  readonly object = new Group();
  readonly #fires = new Map<number, Bit[]>();
  readonly #glows = Array.from({ length: GLOWS }, () => new PointLight("#ff8a3a", 0, 7));
  readonly #flamePaint = flamePaint();
  readonly #smokePaint = smokePaint();
  #time = 0;

  constructor() {
    this.object.add(...this.#glows);
  }

  /** The fires nearest to you light up the room. */
  update(seconds: number, desks: readonly Desk[], flames: ReadonlyMap<number, { readonly heat: number }>, you: Point): void {
    this.#time += seconds;
    for (const [desk, bits] of this.#fires) {
      if (flames.has(desk)) continue;
      for (const { sprite } of bits) sprite.removeFromParent();
      this.#fires.delete(desk);
    }
    for (const [desk, { heat }] of flames) this.#play(this.#fires.get(desk) ?? this.#light(desk), desks[desk]!, heat);
    const burning = [...flames].map(([desk, { heat }]) => ({ at: desks[desk]!.at, heat }));
    this.#glow(burning.sort((a, b) => distance(a.at, you) - distance(b.at, you)));
  }

  #light(desk: number): Bit[] {
    const bits = [...Array.from({ length: TONGUES }, () => this.#tongue()), ...Array.from({ length: CLOUDS }, () => this.#cloud())];
    this.object.add(...bits.map(({ sprite }) => sprite));
    this.#fires.set(desk, bits);
    return bits;
  }

  #tongue(): Bit {
    const sprite = new Sprite(this.#flamePaint);
    sprite.center.set(0.5, 0.12);
    sprite.renderOrder = 5;
    return { sprite, ...somewhereOnDesk(), size: between(0.55, 1.05), seconds: between(0.45, 0.85), offset: Math.random() };
  }

  #cloud(): Bit {
    const sprite = new Sprite(this.#smokePaint);
    sprite.renderOrder = 4;
    return { sprite, ...somewhereOnDesk(), size: between(0.8, 1.3), seconds: between(2, 3), offset: Math.random() };
  }

  #play(bits: Bit[], { at }: Desk, heat: number): void {
    // A small fire is low, and doesn't cover all of the desk yet.
    const spread = 0.3 + 0.7 * heat;
    bits.forEach(({ sprite, x, z, size, seconds, offset }, index) => {
      const part = (this.#time / seconds + offset) % 1;
      const sway = Math.sin(this.#time * 5 + offset * 20) * 0.06 * (1 + part * 2);
      const place = placedAt(at, { x: x * spread + sway, z: z * spread });
      if (index < TONGUES) {
        const tall = size * (0.35 + 0.65 * heat) * Math.sin(Math.PI * (0.25 + part * 0.75)) ** 0.8;
        sprite.position.set(place.x, TABLE.height - 0.05 + part * 0.35 * heat, place.z);
        sprite.scale.set(Math.max(0.001, tall * 0.62), Math.max(0.001, tall * 1.15), 1);
      } else {
        sprite.position.set(place.x + part * 0.4, TABLE.height + 0.7 + part * 2.1, place.z);
        sprite.scale.setScalar(Math.max(0.001, size * heat * Math.sin(Math.PI * part) ** 0.6));
      }
    });
  }

  #glow(burning: Burning[]): void {
    this.#glows.forEach((glow, index) => {
      const fire = burning[index];
      const flicker = 0.85 + 0.15 * Math.sin(this.#time * 17 + index) * Math.sin(this.#time * 7.3);
      glow.intensity = fire ? GLOW * fire.heat * flicker : 0;
      if (fire) glow.position.set(fire.at.x, TABLE.height + 0.9, fire.at.z + 0.2);
    });
  }
}

const somewhereOnDesk = () => ({ x: between(-0.46, 0.46) * TABLE.width, z: between(-0.4, 0.4) * TABLE.depth });
