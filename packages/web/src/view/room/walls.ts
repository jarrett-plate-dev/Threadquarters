import { BufferGeometry, ExtrudeGeometry, Group, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, Path, PlaneGeometry, Shape, ShapeGeometry, Vector2, Vector3 } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { HALVES, type GoodId, type Hole, type Wall } from "@office/core";
import { DOORS, GARDEN_FROM, ROOM, WALL_HEIGHT, WALL_THICKNESS } from "../../simulation/floorPlan.ts";
import type { Breach } from "../../simulation/walls.ts";
import { boxMesh, type Box } from "../shared/boxes.ts";
import { cityAtNight } from "./cityAtNight.ts";
import { outlineOf, randomFrom, rimOf, type Outline } from "./holeShapes.ts";
import { wallpaperFor } from "./looks/wallpapers.ts";

const WALL_TOP = "#17181b";
const PLASTER = "#a8a196";
const BRICK = "#7d4a3a";
/** Less than this and it is as good as closed. */
const A_CRACK = 0.05;

/** Half of the widest hole, with a little wall beside it. */
const HOLE_REACH = 0.7;

/**
 * Each wall is drawn flat, as you look at it from the room: to the right, up, and towards you.
 * This says how that lies in the room, and how far it goes when the side walls stop at `end`.
 */
interface Plan {
  span: (end: number) => [from: number, to: number];
  toRight: Vector3;
  towardsYou: Vector3;
  at: Vector3;
}
const PLANS: Record<Wall, Plan> = {
  back: { span: () => [ROOM.minX, ROOM.maxX], toRight: new Vector3(1, 0, 0), towardsYou: new Vector3(0, 0, 1), at: new Vector3(0, 0, ROOM.minZ) },
  left: { span: (end) => [-end, -ROOM.minZ + WALL_THICKNESS], toRight: new Vector3(0, 0, -1), towardsYou: new Vector3(1, 0, 0), at: new Vector3(ROOM.minX, 0, 0) },
  right: { span: (end) => [ROOM.minZ - WALL_THICKNESS, end], toRight: new Vector3(0, 0, 1), towardsYou: new Vector3(-1, 0, 0), at: new Vector3(ROOM.maxX, 0, 0) },
};
const alongOn = (wall: Wall, along: number): number => (wall === "left" ? -along : along);

export interface WallsNow {
  /** Where the room is open. The walls go that far, but not into the garden. */
  front: number;
  paper: GoodId | null;
  breaches: readonly Breach[];
}

/** Three walls that can have holes in them, with the night behind and the rubble in front. */
export class Walls {
  readonly object = new Group();
  readonly #broken = new MeshStandardMaterial({ color: PLASTER, roughness: 0.95 });
  readonly #night = new MeshBasicMaterial({ map: cityAtNight(0.7, 11) });
  readonly #sides: Record<Wall, Side> = { back: new Side("back"), left: new Side("left"), right: new Side("right") };
  #ledges = new Mesh();
  #front = NaN;
  #shown = "";

  constructor() {
    this.object.add(...Object.values(this.#sides).map(({ object }) => object), this.#ledges);
  }

  show({ front, paper, breaches }: WallsNow): void {
    const now = `${front} ${paper} ${breaches.map(({ hole, open }) => `${hole.id} ${hole.shape} ${open}`).join()}`;
    if (now === this.#shown) return;
    this.#shown = now;
    const end = Math.min(front, GARDEN_FROM);
    const papers = wallpaperFor(paper);
    for (const wall of Object.keys(this.#sides) as Wall[]) {
      const materials = { paint: wall === "back" ? papers.back : papers.sides, broken: this.#broken, night: this.#night };
      this.#sides[wall].build(end, breaches.flatMap((breach) => (breach.hole.wall === wall ? withinWall(breach, end) : [])), materials);
    }
    if (front !== this.#front) this.#layLedges(front, end);
  }

  #layLedges(front: number, end: number): void {
    this.#front = front;
    this.#ledges.removeFromParent();
    this.#ledges.geometry.dispose();
    this.#ledges = ledges(front, end);
    this.object.add(this.#ledges);
  }
}

/** A garden has no wall to break. Close to where it stops, a hole moves over. */
function withinWall({ hole, open }: Breach, end: number): Breach[] {
  if (hole.wall === "back") return [{ hole, open }];
  return hole.along > end ? [] : [{ hole: { ...hole, along: Math.min(hole.along, end - HOLE_REACH) }, open }];
}

type Materials = Record<"paint" | "broken", MeshStandardMaterial> & { night: MeshBasicMaterial };

class Side {
  readonly object = new Group();
  readonly #wall: Wall;

  constructor(wall: Wall) {
    this.#wall = wall;
    const { toRight, towardsYou, at } = PLANS[wall];
    this.object.applyMatrix4(new Matrix4().makeBasis(toRight, new Vector3(0, 1, 0), towardsYou).setPosition(at));
  }

  /** Anew, from the floor up. That takes about a millisecond. */
  build(end: number, breaches: Breach[], { paint, broken, night }: Materials): void {
    for (const part of this.object.children) if (part instanceof Mesh) part.geometry.dispose();
    this.object.clear();
    const holes = breaches.flatMap(({ hole, open }) => (isInWall(hole) && open > A_CRACK ? [{ hole, outline: outlineOf(hole, alongOn(this.#wall, hole.along), open) }] : []));

    const wall = new Mesh(this.#bricks(end, holes.map(({ outline }) => outline)), [paint, broken]);
    wall.castShadow = wall.receiveShadow = true;
    this.object.add(wall);
    if (holes.length === 0) return;

    const rims = new Mesh(mergeGeometries(holes.map(({ hole, outline }): BufferGeometry => new ShapeGeometry(rimOf(outline, hole.along)))), broken);
    rims.position.z = 0.004;
    rims.receiveShadow = true;
    const views = new Mesh(mergeGeometries(holes.map(({ outline: { middle } }): BufferGeometry => new PlaneGeometry(1.8, 2.6).translate(middle.x, 0.95, 0))), night);
    views.position.z = -WALL_THICKNESS - 0.02;
    this.object.add(rims, views, boxMesh(holes.flatMap(({ hole, outline }) => rubble(hole, outline))));
  }

  #bricks(end: number, holes: Outline[]): ExtrudeGeometry {
    const [from, to] = PLANS[this.#wall].span(end);
    const doors = this.#wall === "back" ? HALVES.map((half) => DOORS[half]) : [];
    const wall = new Shape([
      new Vector2(from, 0),
      ...doors.flatMap(({ x, width, height }) => [
        new Vector2(x - width / 2, 0), new Vector2(x - width / 2, height), new Vector2(x + width / 2, height), new Vector2(x + width / 2, 0),
      ]),
      new Vector2(to, 0), new Vector2(to, WALL_HEIGHT), new Vector2(from, WALL_HEIGHT),
    ]);
    wall.holes.push(...holes.map(({ points }) => new Path(points)));
    return new ExtrudeGeometry(wall, { depth: WALL_THICKNESS, bevelEnabled: false }).translate(0, 0, -WALL_THICKNESS);
  }
}

const isInWall = (hole: Hole): hole is Hole & { shape: "person" | "kick" } => hole.shape !== "window";

/** What fell inside. */
function rubble({ along, shape }: Hole, { middle }: Outline): Box[] {
  const random = randomFrom(along);
  return Array.from({ length: shape === "person" ? 11 : 6 }, (_, index): Box => {
    const size = 0.05 + random() * 0.11;
    return {
      size: [size * (1 + random()), size, size * (0.8 + random() * 0.6)],
      at: [middle.x + (random() - 0.5) * 1.5, size / 2, 0.1 + random() ** 2 * 0.8],
      color: index % 3 === 0 ? BRICK : PLASTER,
      tilt: (random() - 0.5) * 0.7,
    };
  });
}

/** On top of the walls, which stop at `end`, and along the open side. */
function ledges(front: number, end: number): Mesh {
  const [width, middleX, thick, top] = [ROOM.maxX - ROOM.minX, (ROOM.minX + ROOM.maxX) / 2, WALL_THICKNESS + 0.02, WALL_HEIGHT + 0.02];
  const back = ROOM.minZ - WALL_THICKNESS;
  return boxMesh([
    { size: [width, 0.04, thick], at: [middleX, top, ROOM.minZ - WALL_THICKNESS / 2], color: WALL_TOP },
    ...[ROOM.minX - WALL_THICKNESS / 2, ROOM.maxX + WALL_THICKNESS / 2].flatMap((x): Box[] => [
      { size: [thick, 0.04, end - back], at: [x, top, (back + end) / 2], color: WALL_TOP },
      { size: [thick, top, 0.02], at: [x, top / 2, end + 0.01], color: WALL_TOP },
    ]),
    { size: [width + WALL_THICKNESS * 2, 0.1, 0.12], at: [middleX, 0.05, front + 0.06], color: WALL_TOP },
  ]);
}
