import { GOOD_IDS, type Agent } from "@office/core";
import { beforeEach, describe, expect, it } from "vitest";
import { placesPeopleGo } from "./carrying.ts";
import { CORRIDORS, FARTHEST_FRONT, KEEP_CLEAR, ROOM, builtInUpTo, walkableUpTo } from "./floorPlan.ts";
import { floorOf, layOut, obstaclesIn } from "./furniture.ts";
import { boundsOf, distance, overlap, placedAt, seenFrom, type Block } from "./geometry.ts";
import { OfficeSimulation } from "./officeSimulation.ts";
import { PIECES } from "./pieces.ts";
import { WalkingGrid } from "./walkingGrid.ts";

const STILL = { x: 0, z: 0 };
const working = (id: string): Agent => ({
  id, source: "t", name: id, leadId: null, projectId: null, project: null, model: null, state: "working",
  since: "1", createdAt: id, signedOffAt: null, hidden: false, reachable: true, url: null,
});

let office: OfficeSimulation;
/** You are simply somewhere else, as if you had walked there. */
const goTo = (x: number, z: number) => {
  office.you.position = { x, z };
  office.update(0, STILL);
};

beforeEach(() => {
  office = new OfficeSimulation(() => 0.99);
});

describe("shapes on the floor", () => {
  it("know a point both ways, whichever way they face", () => {
    const spot = { x: 3, z: -2, facing: 0.7 };
    const point = { x: 1.2, z: 0.4 };
    const back = seenFrom(spot, placedAt(spot, point));
    expect([back.x, back.z].map((value) => value.toFixed(6))).toEqual(["1.200000", "0.400000"]);
    // To the right of somebody who looks at the camera is right.
    expect(placedAt({ x: 0, z: 0, facing: Math.PI / 2 }, { x: 0, z: 1 }).x).toBeCloseTo(1);
  });

  it("overlap only when they really do", () => {
    const square: Block = { x: 0, z: 0, facing: 0, width: 1, depth: 1 };
    expect(overlap(square, { ...square, x: 0.9 })).toBe(true);
    expect(overlap(square, { ...square, x: 1 })).toBe(false);
    // Corner to corner: their upright rectangles overlap, they don't.
    const turned = { ...square, facing: Math.PI / 4 };
    expect(overlap({ ...turned, x: 1.1, z: 1.1 }, turned)).toBe(false);
    expect(overlap({ ...square, x: 0, z: 0, width: 0.1, depth: 0.1 }, square)).toBe(true);
  });
});

describe.each([["as built", []], ["with everything you can buy", GOOD_IDS]] as const)("the furniture %s", (_, owned) => {
  const layout = layOut({}, owned);

  it("follows its own rules, so every piece can go back to where it came from", () => {
    for (const [id, at] of layout.spots) {
      const mine = floorOf(id, at);
      const { minX, maxX, minZ, maxZ } = boundsOf(mine);
      expect([id, minX >= ROOM.minX, maxX <= ROOM.maxX, minZ >= ROOM.minZ, maxZ <= layout.front]).toEqual([id, true, true, true, true]);
      if (PIECES[id]!.isFlat) continue;
      const others = [...obstaclesIn(layout, id), ...KEEP_CLEAR];
      expect([id, mine.some((block) => others.some((other) => overlap(block, other)))]).toEqual([id, false]);
    }
  });

  it("leaves a way to every place people go, and to everything there is to do", () => {
    const grid = new WalkingGrid(walkableUpTo(layout.front), [...builtInUpTo(layout.front), ...obstaclesIn(layout)], CORRIDORS.left);
    expect(grid.unreachable(placesPeopleGo(layout))).toEqual([]);
    expect(layout.uses.filter(({ at }) => grid.unreachable([at]).length > 0).map(({ id }) => id)).toEqual([]);
  });

  it("has everything there that belongs there", () => {
    expect(layout.front).toBe(owned.length > 0 ? FARTHEST_FRONT : ROOM.maxZ);
    expect(layout.spots.has("campfire")).toBe(owned.length > 0);
    expect(layout.spots.size).toBe(owned.length > 0 ? Object.keys(PIECES).length : Object.values(PIECES).filter(({ good }) => !good).length);
  });
});

describe("moving furniture", () => {
  it("takes a desk along with the people at it, and they stay seated", () => {
    office.sync(new Map([["a", working("a")]]), { atOnce: true });
    const seat = { ...office.people.get("a")!.place.spot };
    goTo(-9.2, -0.2);
    expect(office.pieceWithinReach()).toBe("desk");
    office.pickUp();
    expect(office.carrying).toMatchObject({ piece: "desk-1", fits: true });
    goTo(-9.2, 0.1);
    const { place, position, pose } = office.people.get("a")!;
    expect(place.spot.z).toBeCloseTo(seat.z + 0.3);
    expect(distance(position, place.spot)).toBe(0);
    expect(pose).toBe("type");
    const done = office.putDown()!;
    expect(done).toMatchObject({ piece: "desk-1" });
    expect(done.to.z).toBeCloseTo(-1.5);
    expect(office.carrying).toBeNull();
  });

  it("doesn't let it stay on top of something else, in front of a door or around somebody", () => {
    goTo(-16, -3.9);
    office.pickUp();
    expect(office.carrying!.piece).toBe("sideboard");
    goTo(-9, -1.9);
    expect([office.carrying!.fits, office.putDown()]).toEqual([false, null]);
    goTo(-14, -5);
    expect(office.carrying!.fits).toBe(false);
    office.letGo();
    expect(office.layout.spots.get("sideboard")).toEqual(PIECES["sideboard"]!.at);
  });

  it("turns it, and keeps it inside the walls", () => {
    goTo(-16, -3.9);
    office.pickUp();
    office.turn();
    office.turn();
    const { at } = office.carrying!;
    expect(at.facing).toBeCloseTo(Math.PI);
    expect(boundsOf(floorOf("sideboard", at)).minX).toBeCloseTo(ROOM.minX);
  });

  it("clears the way while you carry something, and blocks it again where you put it", () => {
    const wayFrom = (x: number, z: number, to: { x: number; z: number }) => {
      office.you.position = { x, z };
      for (let step = 0; step < 60; step++) office.update(0.05, to);
      return office.you.position;
    };
    expect(wayFrom(9.2, 3.6, { x: 0, z: -1 }).z).toBeGreaterThan(2.2);
    office.pickUp();
    expect(office.carrying!.piece).toBe("desk-8");
    office.letGo();
    office.arrange({ moved: { "desk-2": { x: -8, z: 0, facing: Math.PI / 2 }, nonsense: { x: 0, z: 0, facing: 0 } }, holes: [] });
    expect(office.layout.desks[1]!.at).toEqual({ x: -8, z: 0, facing: Math.PI / 2 });
    office.arrange({ moved: {}, holes: [] });
    expect(office.layout.desks[1]!.at.z).toBe(2);
  });

  it("sends somebody on the way home to where the chair is now", () => {
    const list = new Map([["a", working("a")]]);
    office.sync(list, { atOnce: false });
    for (let step = 0; step < 20; step++) office.update(0.05, STILL);
    office.arrange({ moved: { "desk-1": { x: -9.2, z: -1.5, facing: 0 } }, holes: [] });
    for (let step = 0; step < 400; step++) office.update(0.05, STILL);
    const { position, pose } = office.people.get("a")!;
    expect(position.z).toBeCloseTo(-1.5 - 0.87);
    expect(pose).toBe("type");
  });
});
