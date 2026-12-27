/** How the office is furnished: which pieces there are, where each of them stands, and what is in the way because of it. */
import type { GoodId, Placement } from "@office/core";
import { deskAt, seatAt, standingAt, type Desk } from "./desk.ts";
import { ROOM, frontWith } from "./floorPlan.ts";
import { contains, isWithin, placedAt, type Block, type Spot } from "./geometry.ts";
import { meetingTableAt, type MeetingTable } from "./meetingTable.ts";
import { DESK_COUNT, PIECES, deskId, type Use } from "./pieces.ts";
import { ringAt, type Ring } from "./ring.ts";

const CHAIR_SIZE = 0.5;

/** Leads without a desk wait here, facing the coffee table. */
const seatsOn = (couch: Spot): Spot[] => [-0.6, 0, 0.6].map((x) => ({ ...placedAt(couch, { x, z: 0.15 }), facing: couch.facing }));

/** When even the couch is full. */
function aroundCouch(couch: Spot): Spot[] {
  const table = placedAt(couch, { x: 0, z: 1.25 });
  return [[2.2, 1.75], [2.5, 0.85], [-1.6, 2.15], [2.3, 0.15], [-2.3, 1.15], [1.1, 2.35]].map(([x, z]) => standingAt(couch, x!, z!, table));
}

/** A place at a piece, wherever that stands now. */
export interface PlacedUse extends Use {
  /** The same for as long as the piece is there. */
  id: string;
  piece: string;
  /** Which of the places at that piece it is. */
  nth: number;
}

/** How the office is furnished at the moment. */
export interface Layout {
  /** Where the floor ends, on the side of the camera. */
  front: number;
  spots: ReadonlyMap<string, Spot>;
  /** In the order of their ids. */
  desks: Desk[];
  meetingTable: MeetingTable;
  /** Where a boxing ring would come: over the meeting table. */
  ring: Ring;
  couchSeats: Spot[];
  loungeStanding: Spot[];
  uses: PlacedUse[];
}

export type Placements = Readonly<Record<string, Placement>>;

/** `owned` is what you bought. */
export function layOut(moved: Placements, owned: readonly GoodId[] = []): Layout {
  const there = Object.entries(PIECES).filter(([, { good }]) => good === undefined || owned.includes(good));
  const spots = new Map(there.map(([id, { at }]) => [id, moved[id] ?? at]));
  const couch = spots.get("couch")!;
  return {
    front: frontWith(owned),
    spots,
    desks: Array.from({ length: DESK_COUNT }, (_, index) => deskAt(spots.get(deskId(index))!)),
    meetingTable: meetingTableAt(spots.get("meeting-table")!),
    ring: ringAt(spots.get("meeting-table")!),
    couchSeats: seatsOn(couch),
    loungeStanding: aroundCouch(couch),
    uses: there.flatMap(([piece, { uses = [] }]) => uses.map((use, index) => ({ ...use, id: `${piece}:${index}`, piece, nth: index, at: seatAt(spots.get(piece)!, use.at.x, use.at.z, use.at.facing) }))),
  };
}

/** What a piece takes up when it stands there, chairs included. */
export function floorOf(id: string, at: Spot): Block[] {
  const { size, chairs } = PIECES[id]!;
  const [width, depth] = size;
  return [{ ...at, width, depth }, ...(chairs?.(at) ?? []).map((chair) => ({ ...chair, width: CHAIR_SIZE, depth: CHAIR_SIZE }))];
}

/** Whether a place at one piece is under another by now, or in the wall. */
export function isCovered({ spots, front }: Layout, { piece, at }: PlacedUse): boolean {
  if (!isWithin({ ...ROOM, maxZ: front }, at)) return true;
  return [...spots].some(([id, spot]) => id !== piece && !PIECES[id]!.isFlat && floorOf(id, spot).some((block) => contains(block, at)));
}

/** Everything in the way, except these. */
export function obstaclesIn({ spots }: Layout, ...except: (string | null | undefined)[]): Block[] {
  return [...spots].flatMap(([id, at]) => (except.includes(id) || PIECES[id]!.isFlat ? [] : floorOf(id, at)));
}
