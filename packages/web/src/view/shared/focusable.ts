import { CylinderGeometry, Mesh, Raycaster, Vector2, type Camera, type Object3D } from "three";
import type { Focus } from "../../simulation/focus.ts";

const KEY = "focus";
/** Clicks only look at things on this layer. The camera doesn't draw it. */
const CLICKABLE = 1;

/** Makes a thing clickable: a click on it turns your attention there. Null and it is just a thing again. */
export function makeFocusable(thing: Object3D, focus: Focus | null): void {
  thing.userData[KEY] = focus;
  thing.traverse(({ layers }) => (focus ? layers.enable(CLICKABLE) : layers.disable(CLICKABLE)));
}

const PERSON_SHAPE = new CylinderGeometry(0.4, 0.4, 1.7, 8).translate(0, 0.85, 0);

/** An invisible stand-in to click on. Testing a real body against the pointer is far too slow. */
export function clickableBody(focus: Focus): Mesh {
  const body = new Mesh(PERSON_SHAPE);
  body.userData[KEY] = focus;
  body.layers.set(CLICKABLE);
  return body;
}

/** What is under the pointer. Coordinates are 0 to 1 from the top left. */
export function focusAt(camera: Camera, scene: Object3D, x: number, y: number): Focus | null {
  const ray = new Raycaster();
  ray.layers.set(CLICKABLE);
  ray.setFromCamera(new Vector2(x * 2 - 1, 1 - y * 2), camera);
  let object: Object3D | null = ray.intersectObject(scene, true)[0]?.object ?? null;
  while (object && !object.userData[KEY]) object = object.parent;
  return (object?.userData[KEY] as Focus | undefined) ?? null;
}
