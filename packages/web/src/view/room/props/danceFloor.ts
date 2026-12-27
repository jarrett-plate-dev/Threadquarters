import { Color, Group, InstancedMesh, Matrix4, MeshBasicMaterial, type BufferGeometry } from "three";
import type { Pose } from "../../../simulation/pose.ts";
import type { Prop } from "./prop.ts";
import { ball, box, merged, pools, rod, shining, solid, tube, type Part, type Triple } from "../../shared/shapes.ts";

const FLOOR = { size: 2.6, height: 0.06, tiles: 6, tile: 0.4 };
const COLORS = ["#ff4f7b", "#ffb52e", "#3fd6c0", "#6f7bff", "#c65cf0", "#7fe05a"].map((color) => new Color(color));
const BEAT = 0.48;
/** How bright the tiles are while nobody dances, right on the beat, and just before the next. */
const GLOW = { idle: 0.22, onBeat: 1, before: 0.5 };

/** Which colour a tile has, in one of a few patterns. Column and row are counted from the middle. */
const PATTERNS: readonly ((column: number, row: number, beat: number) => number)[] = [
  (column, row, beat) => Math.floor(Math.max(Math.abs(column), Math.abs(row))) + beat,
  (column, row, beat) => (Math.abs(column + row + beat) % 2) * 3 + beat,
  (column, _, beat) => Math.floor(Math.abs(column)) + beat,
  (column, row, beat) => Math.abs(Math.floor((column + row) / 2)) + beat,
];
const BEATS_PER_PATTERN = 8;

const BALL = { x: -1.12, y: 1.86, z: -1.12, radius: 0.17 };
/** What it throws on the floor. */
const SPOTS = 12;
const spotAt = (index: number): Triple => [Math.cos(index * 2.4) * (0.2 + index * 0.08), FLOOR.height + 0.012, Math.sin(index * 2.4) * (0.2 + index * 0.08)];

const isDancing = (pose: Pose | null): boolean => pose === "dance" || pose === "shuffle";

export function buildDanceFloor(): Prop {
  const paint = new MeshBasicMaterial({ toneMapped: false });
  const tiles = tileFloor(paint);
  const mirrorBall = solid(mirrors());
  mirrorBall.position.set(BALL.x, BALL.y, BALL.z);
  const lights = shining(pools("#8a86a8", 0.2, ...Array.from({ length: SPOTS }, (_, index) => spotAt(index))));
  lights.visible = false;
  let [time, beat] = [0, 0];

  colorTiles(tiles, 0);
  paint.color.setScalar(GLOW.idle);
  return {
    object: new Group().add(solid(merged(frame())), tiles, mirrorBall, lights),
    update(seconds, doing) {
      lights.visible = doing.some(isDancing);
      if (!lights.visible) {
        paint.color.setScalar(GLOW.idle);
        return;
      }
      time += seconds;
      if (Math.floor(time / BEAT) !== beat) {
        beat = Math.floor(time / BEAT);
        colorTiles(tiles, beat);
      }
      paint.color.setScalar(GLOW.onBeat - (GLOW.onBeat - GLOW.before) * ((time / BEAT) % 1));
      mirrorBall.rotation.y = lights.rotation.y = time * 1.2;
    },
  };
}

function tileFloor(paint: MeshBasicMaterial): InstancedMesh {
  const { tiles: across, tile, height } = FLOOR;
  const tiles = new InstancedMesh(merged([box("#ffffff", [tile - 0.03, 0.012, tile - 0.03], [0, 0, 0])]), paint, across * across);
  const place = new Matrix4();
  for (let index = 0; index < tiles.count; index++) tiles.setMatrixAt(index, place.makeTranslation(fromMiddle(index % across) * tile, height - 0.004, fromMiddle(Math.floor(index / across)) * tile));
  return tiles;
}

const fromMiddle = (index: number): number => index - (FLOOR.tiles - 1) / 2;

function colorTiles(tiles: InstancedMesh, beat: number): void {
  const pattern = PATTERNS[Math.floor(beat / BEATS_PER_PATTERN) % PATTERNS.length]!;
  for (let index = 0; index < tiles.count; index++) {
    const color = pattern(fromMiddle(index % FLOOR.tiles), fromMiddle(Math.floor(index / FLOOR.tiles)), beat);
    tiles.setColorAt(index, COLORS[color % COLORS.length]!);
  }
  tiles.instanceColor!.needsUpdate = true;
}

function frame(): Part[] {
  const { size, height } = FLOOR;
  const [edge, thick] = [size / 2 - 0.05, 0.1];
  return [
    box("#1b1d21", [size, height - 0.012, size], [0, (height - 0.012) / 2, 0]),
    ...[-edge, edge].flatMap((side) => [box("#50545c", [size, height, thick], [0, height / 2, side]), box("#50545c", [thick, height, size], [side, height / 2, 0])]),
    tube("#1b1d21", [0.05, 0.1], 0.05, [BALL.x, height + 0.02, BALL.z]),
    rod("#8d949e", 0.016, [BALL.x, height, BALL.z], [BALL.x, BALL.y, BALL.z]),
    ball("#c9a04e", 0.03, [BALL.x, BALL.y + BALL.radius, BALL.z], { sides: 6 }),
  ];
}

/** Rows of little squares, some of them just catching the light. */
function mirrors(): BufferGeometry {
  const rows = 7;
  return merged([
    ball("#5d6570", BALL.radius - 0.012, [0, 0, 0]),
    ...Array.from({ length: rows }, (_, row) => {
      const up = ((row + 0.5) / rows - 0.5) * Math.PI;
      const around = Math.max(4, Math.round(14 * Math.cos(up)));
      return Array.from({ length: around }, (_, index) => {
        const angle = (index / around) * 2 * Math.PI;
        const color = (index * 5 + row * 3) % 7 === 0 ? "#ffffff" : (index + row) % 2 ? "#b7c3d1" : "#8793a3";
        const reach = Math.cos(up) * BALL.radius;
        return box(color, [0.062, 0.062, 0.012], [Math.sin(angle) * reach, Math.sin(up) * BALL.radius, Math.cos(angle) * reach], { turn: [-up, angle, 0] });
      });
    }).flat(),
  ]);
}
