import { ExtrudeGeometry, Group, Mesh, MeshBasicMaterial, NearestFilter, PlaneGeometry, Shape } from "three";
import { between } from "../../cartoon/bits.ts";
import { paintable } from "../../shared/canvasTexture.ts";
import { isInUse, type Prop } from "./prop.ts";
import { ball, box, glowing, merged, pools, rod, shining, solid, tube, type Part } from "../../shared/shapes.ts";

const PURPLE = "#5a3f8a";
const DARK = "#1f2228";
const YELLOW = "#e0a92e";

const HEIGHT = 1.75;
/** From its lower edge to its upper one. It leans back, so you can also see it from above. */
const SCREEN = { width: 0.56, lower: { y: 1.02, z: 0.12 }, upper: { y: 1.46, z: -0.2 } };
const LEAN = Math.atan2(SCREEN.lower.z - SCREEN.upper.z, SCREEN.upper.y - SCREEN.lower.y);

export function buildArcade(): Prop {
  const game = new MothGame();
  const { width, lower, upper } = SCREEN;
  const screen = new Mesh(new PlaneGeometry(width, Math.hypot(upper.y - lower.y, upper.z - lower.z)), game.paint);
  screen.position.set(0, (lower.y + upper.y) / 2, (lower.z + upper.z) / 2 + 0.006);
  screen.rotation.x = -LEAN;
  return {
    object: new Group().add(solid(merged(cabinet())), glowing(merged(lights())), screen, shining(pools("#5b3f9a", 0.7, [0, 0.015, 0.5]))),
    update: (seconds, doing) => game.update(seconds, isInUse(doing)),
  };
}

function cabinet(): Part[] {
  // Its side, with the front to the right.
  const side = new Shape();
  side.moveTo(-0.38, 0);
  side.lineTo(0.34, 0);
  side.lineTo(0.36, 0.8);
  side.lineTo(0.38, 0.92);
  side.lineTo(0.2, 1.04);
  side.lineTo(-0.1, 1.5);
  side.lineTo(-0.03, 1.56);
  side.lineTo(-0.07, HEIGHT);
  side.lineTo(-0.38, HEIGHT);
  const panel = (x: number): Part => ({ color: PURPLE, shape: new ExtrudeGeometry(side, { depth: 0.05, bevelEnabled: false }).rotateY(-Math.PI / 2).translate(x + 0.025, 0, 0) });
  const { lower, upper } = SCREEN;
  return [
    panel(-0.34),
    panel(0.34),
    box(DARK, [0.63, 0.8, 0.68], [0, 0.42, -0.02]),
    box("#33283f", [0.63, 0.86, 0.14], [0, 1.3, -0.31]),
    box(DARK, [0.63, 0.55, 0.02], [0, (lower.y + upper.y) / 2, (lower.z + upper.z) / 2 - 0.012], { turn: [-LEAN, 0, 0] }),
    box(PURPLE, [0.63, 0.2, 0.3], [0, HEIGHT - 0.1, -0.225]),
    // Where you play.
    box("#33283f", [0.63, 0.05, 0.27], [0, 0.93, 0.235], { turn: [0.33, 0, 0] }),
    rod("#c6ced6", 0.012, [-0.16, 0.94, 0.24], [-0.15, 1.05, 0.26]),
    ball("#ff5a4a", 0.035, [-0.15, 1.06, 0.26], { sides: 10 }),
    // Where the coins go.
    box("#3b404a", [0.3, 0.34, 0.02], [0, 0.42, 0.33]),
    ...[-0.06, 0.06].map((x) => box(YELLOW, [0.05, 0.07, 0.02], [x, 0.5, 0.34])),
  ];
}

/** The sign on top with a moth on it, and the buttons. */
function lights(): Part[] {
  const slant = 0.2;
  return [
    box("#ffcf5a", [0.63, 0.17, 0.02], [0, 1.655, -0.045], { turn: [-slant, 0, 0] }),
    ...[-1, 1].flatMap((side) => [
      tube("#d13f8a", 0.05, 0.012, [side * 0.055, 1.675, -0.032], { turn: [Math.PI / 2 - slant, 0, 0], sides: 10 }),
      tube("#d13f8a", 0.032, 0.012, [side * 0.045, 1.62, -0.021], { turn: [Math.PI / 2 - slant, 0, 0], sides: 10 }),
      box("#6f3fc0", [0.13, 0.03, 0.012], [side * 0.21, 1.67, -0.033], { turn: [-slant, 0, 0] }),
      box("#6f3fc0", [0.09, 0.03, 0.012], [side * 0.21, 1.62, -0.023], { turn: [-slant, 0, 0] }),
    ]),
    box("#33283f", [0.022, 0.12, 0.016], [0, 1.655, -0.027], { turn: [-slant, 0, 0] }),
    ...["#5fe08a", "#6fc3f0", "#ffd24a"].map((color, index) => tube(color, 0.026, 0.02, [0.06 + index * 0.075, 0.955 - (index % 2) * 0.012, 0.235 + (index % 2) * 0.035], { turn: [0.33, 0, 0], sides: 10 })),
  ];
}

const PIXELS = 64;
const LAMP = { x: 32, y: 54 };
/** Pictures per second. */
const PACE = { idle: 5, busy: 16 };
const MOTHS = ["#ff7ab0", "#7fe0ff", "#a8f07a", "#ffb35a", "#d0a0ff"];
/** Then it begins again. */
const FULL = 14;

interface Moth {
  x: number;
  y: number;
  speed: number;
  /** Of its wings. */
  beat: number;
}

/** A game that nobody ever made: swing the light of your lamp over the moths. */
class MothGame {
  readonly #canvas = paintable(PIXELS, PIXELS);
  readonly paint = new MeshBasicMaterial({ map: this.#canvas.texture, toneMapped: false });
  readonly #moths: Moth[] = MOTHS.map((_, index) => ({ x: 8 + index * 12, y: 8 + ((index * 17) % 28), speed: index % 2 ? 0.8 : -0.7, beat: index }));
  #sincePicture = 0;
  #turn = 0;
  #caught = 5;

  constructor() {
    this.#canvas.texture.magFilter = NearestFilter;
    this.#draw();
  }

  update(seconds: number, isPlayed: boolean): void {
    this.#sincePicture += seconds;
    if (this.#sincePicture < 1 / (isPlayed ? PACE.busy : PACE.idle)) return;
    this.#sincePicture = 0;
    this.#turn += isPlayed ? 0.13 : 0.07;
    for (const moth of this.#moths) this.#fly(moth);
    this.#draw();
    this.#canvas.texture.needsUpdate = true;
  }

  /** Where the lamp points, from straight up. */
  get #aim(): number {
    return Math.sin(this.#turn) * 0.95;
  }

  #fly(moth: Moth): void {
    moth.beat += 0.7;
    moth.x += moth.speed;
    moth.y += Math.sin(moth.beat) * 1.2;
    if (moth.x < 3 || moth.x > PIXELS - 4) moth.speed *= -1;
    if (!this.#isLit(moth) || Math.random() > 0.12) return;
    this.#caught = (this.#caught + 1) % FULL;
    moth.x = moth.speed > 0 ? 3 : PIXELS - 4;
    moth.y = between(10, 38);
  }

  #isLit({ x, y }: Moth): boolean {
    return Math.abs(Math.atan2(x - LAMP.x, LAMP.y - y) - this.#aim) < 0.2;
  }

  #draw(): void {
    const { paint } = this.#canvas;
    this.#block("#1a1546", 0, 0, PIXELS, PIXELS);
    this.#block("#2c2468", 0, 34, PIXELS, 30);
    for (let star = 0; star < 12; star++) this.#block("#6f68b8", (star * 23) % 64, (star * 13) % 36, 1, 1);
    paint.fillStyle = "#ffe27a";
    paint.beginPath();
    paint.moveTo(LAMP.x, LAMP.y);
    paint.lineTo(LAMP.x + Math.sin(this.#aim - 0.2) * 70, LAMP.y - Math.cos(this.#aim - 0.2) * 70);
    paint.lineTo(LAMP.x + Math.sin(this.#aim + 0.2) * 70, LAMP.y - Math.cos(this.#aim + 0.2) * 70);
    paint.fill();
    this.#block("#3a8f5c", 0, 58, PIXELS, 6);
    this.#block("#d9d2c2", LAMP.x - 3, LAMP.y - 2, 7, 6);
    this.#block("#c2453a", LAMP.x - 4, LAMP.y - 4, 9, 2);
    for (let index = 0; index < MOTHS.length; index++) this.#drawMoth(this.#moths[index]!, MOTHS[index]!);
    for (let one = 0; one < this.#caught; one++) this.#block("#ffd24a", 3 + one * 4, 2, 3, 3);
  }

  #drawMoth(moth: Moth, color: string): void {
    const wings = this.#isLit(moth) ? "#ffffff" : color;
    const up = Math.sin(moth.beat) > 0 ? 3 : 0;
    this.#block(wings, moth.x - 3, moth.y - up, 3, 3);
    this.#block(wings, moth.x + 1, moth.y - up, 3, 3);
    this.#block("#40306a", moth.x, moth.y - 2, 1, 4);
  }

  #block(color: string, x: number, y: number, width: number, height: number): void {
    const { paint } = this.#canvas;
    paint.fillStyle = color;
    paint.fillRect(Math.round(x), Math.round(y), width, height);
  }
}
