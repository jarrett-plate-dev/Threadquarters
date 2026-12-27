import { CircleGeometry, Group, Mesh, MeshStandardMaterial, TorusGeometry } from "three";
import type { Timer } from "@office/core";
import { CLOCK, ROOM } from "../../simulation/floorPlan.ts";
import { TIMER_COLORS } from "../../shared/timerWords.ts";
import { paintable } from "../shared/canvasTexture.ts";
import { makeFocusable } from "../shared/focusable.ts";

const PIXELS = 320;
const MIDDLE = PIXELS / 2;
const HOUR_MS = 60 * 60 * 1000;

/** The part of a turn the long hand has made at a moment, from the top. */
const longHandAt = (ms: number): number => {
  const at = new Date(ms);
  return (at.getMinutes() + at.getSeconds() / 60) / 60;
};

/** The clock on the wall. While your timer runs, the time that is left lies on it as a slice, up to where the long hand will be. */
export class Clock {
  readonly object = new Group();
  readonly #painting = paintable(PIXELS, PIXELS);
  readonly #ring = new MeshStandardMaterial({ color: "#2a2c31", roughness: 0.5 });
  #timer: Timer | null = null;
  #painted = "";

  constructor() {
    const face = new Mesh(new CircleGeometry(CLOCK.radius, 48), new MeshStandardMaterial({ map: this.#painting.texture, emissiveMap: this.#painting.texture, emissive: "#ffffff", emissiveIntensity: 0.25, roughness: 0.6 }));
    const ring = new Mesh(new TorusGeometry(CLOCK.radius, 0.035, 12, 48), this.#ring);
    this.object.add(face, ring);
    this.object.position.set(CLOCK.x, CLOCK.y, ROOM.minZ + 0.05);
    makeFocusable(this.object, { on: "timer" });
  }

  show(timer: Timer | null): void {
    this.#timer = timer;
  }

  update(): void {
    const now = Date.now();
    const isOver = this.#timer?.isOver ?? false;
    // Glows until you have seen that it's time.
    this.#ring.emissive.set(isOver ? TIMER_COLORS[this.#timer!.kind] : "#000000");
    this.#ring.emissiveIntensity = 1.2 + Math.sin(now / 180);
    const shown = `${Math.floor(now / 1000)} ${this.#timer?.endsAt} ${isOver}`;
    if (shown === this.#painted) return;
    this.#painted = shown;
    this.#paintAt(now);
  }

  #paintAt(now: number): void {
    const { paint, texture } = this.#painting;
    paint.fillStyle = "#efe9db";
    paint.fillRect(0, 0, PIXELS, PIXELS);
    if (this.#timer && !this.#timer.isOver) this.#paintSlice(this.#timer, now);
    for (let mark = 0; mark < 12; mark++) this.#line(mark / 12, mark % 3 === 0 ? 118 : 128, 142, mark % 3 === 0 ? 9 : 5, "#2a2c31");
    const long = longHandAt(now);
    this.#line((new Date(now).getHours() % 12) / 12 + long / 12, -12, 78, 12, "#2a2c31");
    this.#line(long, -16, 116, 8, "#2a2c31");
    this.#line(new Date(now).getSeconds() / 60, -24, 124, 3, "#9e1d1f");
    texture.needsUpdate = true;
  }

  #paintSlice({ kind, endsAt }: Timer, now: number): void {
    const { paint } = this.#painting;
    const left = Math.min(1, Math.max(0, (Date.parse(endsAt) - now) / HOUR_MS));
    const from = longHandAt(now) * 2 * Math.PI - Math.PI / 2;
    paint.fillStyle = TIMER_COLORS[kind];
    paint.beginPath();
    paint.moveTo(MIDDLE, MIDDLE);
    paint.arc(MIDDLE, MIDDLE, 112, from, from + left * 2 * Math.PI);
    paint.fill();
  }

  #line(turn: number, from: number, to: number, width: number, color: string): void {
    const { paint } = this.#painting;
    const [x, y] = [Math.sin(turn * 2 * Math.PI), -Math.cos(turn * 2 * Math.PI)];
    paint.strokeStyle = color;
    paint.lineWidth = width;
    paint.lineCap = "round";
    paint.beginPath();
    paint.moveTo(MIDDLE + x * from, MIDDLE + y * from);
    paint.lineTo(MIDDLE + x * to, MIDDLE + y * to);
    paint.stroke();
  }
}
