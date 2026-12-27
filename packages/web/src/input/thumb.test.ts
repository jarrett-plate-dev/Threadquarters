import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Thumb, type Push } from "./thumb.ts";

type Finger = [id: number, x: number, y: number];

describe("walking with a thumb", () => {
  let surface: EventTarget;
  let thumb: Thumb;
  let push: Push | null;
  let zoomed: number;

  beforeEach(() => {
    vi.stubGlobal("window", new EventTarget());
    surface = new EventTarget();
    push = null;
    zoomed = 0;
    thumb = new Thumb(surface as HTMLElement, { push: (now) => (push = now), zoom: (notches) => (zoomed += notches) });
  });
  afterEach(() => vi.unstubAllGlobals());

  const send = (target: EventTarget, type: string, [pointerId, clientX, clientY]: Finger, pointerType = "touch") =>
    target.dispatchEvent(Object.assign(new Event(type), { pointerId, pointerType, clientX, clientY }));
  const down = (finger: Finger, pointerType?: string) => send(surface, "pointerdown", finger, pointerType);
  const move = (finger: Finger) => send(window, "pointermove", finger);
  const up = (finger: Finger) => send(window, "pointerup", finger);

  it("goes where you push, slowly for a small push and never faster than full speed", () => {
    down([1, 100, 100]);
    move([1, 128, 100]);
    expect(thumb.steering()).toEqual({ x: 0.5, z: 0 });
    move([1, 100, 500]);
    expect(thumb.steering()).toEqual({ x: 0, z: 1 });
    up([1, 100, 500]);
    expect(thumb.steering()).toEqual({ x: 0, z: 0 });
    expect(push).toBe(null);
  });

  it("leaves a tap and the mouse to the room", () => {
    down([1, 100, 100]);
    move([1, 104, 103]);
    expect(push).toBe(null);
    up([1, 104, 103]);
    down([2, 100, 100], "mouse");
    move([2, 200, 100]);
    expect(push).toBe(null);
  });

  it("zooms with two fingers and stands still meanwhile", () => {
    down([1, 100, 100]);
    down([2, 200, 100]);
    move([1, 55, 100]);
    expect(zoomed).toBeCloseTo(-1);
    expect(push).toBe(null);
    up([2, 200, 100]);
    expect(thumb.steering()).toEqual({ x: 0, z: 0 });
  });
});
