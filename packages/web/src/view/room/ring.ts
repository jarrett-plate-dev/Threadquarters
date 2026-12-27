import { Group, Mesh, MeshStandardMaterial, PlaneGeometry } from "three";
import type { Spot } from "../../simulation/geometry.ts";
import { RING, RING_LANDS } from "../../simulation/ring.ts";
import { boxMesh, type Box } from "../shared/boxes.ts";
import { paintable } from "../shared/canvasTexture.ts";
import { makeFocusable } from "../shared/focusable.ts";

/** Red on the left, blue on the right. */
export const CORNER_COLORS = ["#b8302a", "#2f62b0"] as const;
const WHITE = "#efe9db";
const APRON = "#22252b";
const POST = "#50545c";
const WOOD = "#6e4a30";
const POST_HEIGHT = 1.12;

/** Where it waits, above everything you can see. */
const UP = 9;
/** The table goes first. */
const COMES_AFTER = 0.4;
const LEAVES_IN = 0.8;

/** The boxing ring. It drops from the ceiling where the meeting table is, and is pulled up again when somebody was right. */
export class RingModel {
  readonly object = new Group();
  #isWanted = false;
  #time = Infinity;

  constructor() {
    this.object.add(boxMesh([...platform(), ...ropes()]), mat());
    this.object.visible = false;
  }

  update(seconds: number, { isWanted, isDown, at }: { isWanted: boolean; isDown: boolean; at: Spot }): void {
    if (isWanted !== this.#isWanted) {
      this.#isWanted = isWanted;
      this.#time = 0;
      makeFocusable(this.object, isWanted ? { on: "fight" } : null);
    }
    this.#time += seconds;
    const part = isWanted ? partOf(this.#time - COMES_AFTER, RING_LANDS - COMES_AFTER) : partOf(this.#time, LEAVES_IN);
    this.object.visible = isWanted ? part > 0 : part < 1;
    this.object.position.set(at.x, isDown ? 0 : UP * (isWanted ? 1 - part ** 2 : part ** 2), at.z);
    this.object.rotation.y = at.facing;
  }
}

const partOf = (passed: number, seconds: number): number => Math.max(0, Math.min(1, passed / seconds));

function platform(): Box[] {
  const { width, depth, height } = RING;
  return [
    { size: [width, height - 0.02, depth], at: [0, (height - 0.02) / 2, 0], color: APRON },
    { size: [width + 0.01, 0.05, depth + 0.01], at: [0, height - 0.1, 0], color: WHITE },
    // A step up for each of them.
    ...[-1, 1].map((side): Box => ({ size: [0.42, height / 2, 0.8], at: [side * (width / 2 + 0.21), height / 4, 0], color: WOOD })),
  ];
}

function ropes(): Box[] {
  const [side, front] = [RING.width / 2 - 0.08, RING.depth / 2 - 0.08];
  const corners = [-1, 1].flatMap((x) =>
    [-1, 1].flatMap((z): Box[] => [
      { size: [0.08, POST_HEIGHT, 0.08], at: [x * side, RING.height + POST_HEIGHT / 2, z * front], color: POST },
      { size: [0.17, 0.72, 0.17], at: [x * (side - 0.05), RING.height + 0.68, z * (front - 0.05)], color: CORNER_COLORS[x < 0 ? 0 : 1] },
    ]),
  );
  const lines = [WHITE, ...CORNER_COLORS].flatMap((color, index) => {
    const y = RING.height + 0.36 + index * 0.31;
    return [-1, 1].flatMap((way): Box[] => [
      { size: [side * 2, 0.028, 0.028], at: [0, y, way * front], color },
      { size: [0.028, 0.028, front * 2], at: [way * side, y, 0], color },
    ]);
  });
  return [...corners, ...lines];
}

/** What they stand on, with the corners in their colours. */
function mat(): Mesh {
  const [width, depth] = [880, 640];
  const { texture, paint } = paintable(width, depth);
  paint.fillStyle = "#cfc8b6";
  paint.fillRect(0, 0, width, depth);
  paint.globalAlpha = 0.75;
  for (const [x, color] of [[0, CORNER_COLORS[0]], [width, CORNER_COLORS[1]]] as const) {
    for (const y of [0, depth]) {
      paint.fillStyle = color;
      paint.beginPath();
      paint.arc(x, y, 150, 0, 2 * Math.PI);
      paint.fill();
    }
  }
  paint.globalAlpha = 0.5;
  paint.strokeStyle = paint.fillStyle = "#5b574e";
  paint.lineWidth = 8;
  paint.beginPath();
  paint.arc(width / 2, depth / 2, 190, 0, 2 * Math.PI);
  paint.stroke();
  paint.textAlign = "center";
  paint.font = '600 118px "Barlow Condensed"';
  paint.fillText("FIGHT", width / 2, 312);
  paint.fillText("NIGHT", width / 2, 416);
  const mesh = new Mesh(new PlaneGeometry(RING.width, RING.depth).rotateX(-Math.PI / 2), new MeshStandardMaterial({ map: texture, roughness: 0.9 }));
  mesh.position.y = RING.height;
  mesh.receiveShadow = true;
  return mesh;
}
