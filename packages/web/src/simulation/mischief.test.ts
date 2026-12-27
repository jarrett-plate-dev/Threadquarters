import type { Agent } from "@office/core";
import { beforeEach, describe, expect, it } from "vitest";
import { DOORS, FARTHEST_FRONT, GARDEN_FROM, ROOM, WHITEBOARD, WINDOWS } from "./floorPlan.ts";
import type { Happening } from "./happenings.ts";
import { OfficeSimulation } from "./officeSimulation.ts";
import type { Pose } from "./pose.ts";
import { Walls } from "./walls.ts";

const STILL = { x: 0, z: 0 };
const agent = (id: string, change: Partial<Agent> = {}): Agent => ({
  id, source: "t", name: id, leadId: null, projectId: null, project: null, model: null, state: "working",
  since: "1", createdAt: id, signedOffAt: null, hidden: false, reachable: true, url: null, ...change,
});
const listOf = (...agents: Agent[]) => new Map(agents.map((one) => [one.id, one]));

let office: OfficeSimulation;
let happened: Happening[];
const run = (seconds: number) => {
  for (let step = 0; step < seconds * 20; step++) office.update(0.05, STILL);
  happened.push(...office.takeHappenings());
};
const whatHappened = () => happened.map(({ what }) => what);
/** Beside somebody, on the side given, so they fly the other way. */
const standBeside = (id: string, dx: number, dz: number) => {
  const { x, z } = office.people.get(id)!.position;
  office.you.standAt({ x: x + dx, z: z + dz, facing: Math.atan2(-dx, -dz) });
};

beforeEach(() => {
  office = new OfficeSimulation(() => 0.99);
  happened = [];
});

describe("kicking somebody out", () => {
  it("sends them through the wall and back to their chair, where they go on working", () => {
    office.sync(listOf(agent("a")), { atOnce: true });
    standBeside("a", 0.9, 0);
    office.kick();
    expect(office.you.pose).toBe("dropkick");
    run(0.6);
    expect(office.people.get("a")!.pose).toBe("tumble");
    expect(office.spectacle).not.toBeNull();
    run(1.5);
    expect(office.people.get("a")!.position.x).toBeLessThan(ROOM.minX);
    run(2);
    const a = office.people.get("a")!;
    expect([a.flight, a.pose, a.position]).toEqual([null, "dizzy", { x: a.place.spot.x, z: a.place.spot.z }]);
    run(3);
    expect(a.pose).toBe("type");
    expect(whatHappened()).toEqual(["swing", "hit", "wall-breaks", "star", "back"]);
    expect(office.breaches.map(({ hole }) => hole)).toMatchObject([{ wall: "left", shape: "person" }]);
  });

  it("doesn't make them forget their note", () => {
    office.sync(listOf(agent("a")), { atOnce: true });
    office.sync(listOf(agent("a", { state: "waiting" })), { atOnce: false });
    run(0.5);
    standBeside("a", 0.6, 0);
    office.kick();
    run(1);
    expect(office.notesOnTheWay()).toEqual(["a"]);
    expect(office.people.get("a")!.inHand).toBeNull();
    const poses: Pose[] = [];
    for (let step = 0; step < 800; step++) {
      office.update(0.05, STILL);
      const { pose } = office.people.get("a")!;
      if (pose !== poses.at(-1)) poses.push(pose);
    }
    expect(poses).toEqual(["tumble", "dizzy", "carry", "post", "walk", "raise-hand"]);
  });

  it("is the end of it for somebody who was leaving anyway", () => {
    office.sync(listOf(agent("a")), { atOnce: true });
    office.sync(listOf(), { atOnce: false });
    run(0.3);
    standBeside("a", 0.8, 0);
    office.kick();
    run(6);
    expect(office.people.size).toBe(0);
  });

  it("does nothing to somebody out of reach, or who is in the air already", () => {
    office.sync(listOf(agent("a")), { atOnce: true });
    standBeside("a", 3, 0);
    office.kick();
    run(2);
    expect(whatHappened()).toEqual(["swing"]);
  });
});

describe("where they go through", () => {
  let walls: Walls;
  beforeEach(() => {
    walls = new Walls();
  });
  const back = (x: number) => walls.straightAhead({ x, z: 0 }, Math.PI);
  const left = (z: number) => walls.straightAhead({ x: 0, z }, -Math.PI / 2);

  it("is straight on", () => {
    expect(back(0)).toMatchObject({ side: "back", along: expect.closeTo(0), point: { z: ROOM.minZ } });
    expect(walls.straightAhead({ x: 14, z: 1 }, Math.PI / 2)).toMatchObject({ side: "right", along: expect.closeTo(1) });
    expect(walls.straightAhead({ x: 0, z: 3 }, 0)).toMatchObject({ side: "front", point: { z: ROOM.maxZ } });
  });

  it("is a window when there is one, and the door when it's that", () => {
    expect(walls.wayOut(back(WINDOWS[0]!.x + 0.5), "person")).toMatchObject({ through: "hole", hole: { shape: "window", along: WINDOWS[0]!.x } });
    expect(walls.wayOut(back(DOORS.right.x), "person")).toMatchObject({ through: "opening" });
    expect(walls.wayOut(walls.straightAhead({ x: 0, z: 0 }, 0), "person").through).toBe("opening");
  });

  it("is never the whiteboard, and a door only holds against a foot", () => {
    expect(walls.wayOut(back(WHITEBOARD.x), "person").through).toBe("nothing");
    expect(walls.wayOut(back(DOORS.left.x), "kick").through).toBe("nothing");
  });

  it("is an old hole when that is close, which gets bigger if it has to", () => {
    const first = walls.wayOut(left(1), "kick");
    if (first.through !== "hole") throw new Error("That wall should have given way.");
    walls.break(first.hole);
    expect(walls.wayOut(left(1.5), "kick")).toMatchObject({ isNew: false, at: { along: expect.closeTo(1) } });
    expect(walls.wayOut(left(1.5), "person")).toMatchObject({ isNew: true, hole: { id: first.hole.id, shape: "person" } });
    expect(walls.wayOut(left(3), "person")).toMatchObject({ isNew: true, at: { along: expect.closeTo(3) } });
  });

  it("grows with the room, and in the garden is over the hedge", () => {
    walls.front = FARTHEST_FRONT;
    expect(walls.wayOut(left(22), "person")).toMatchObject({ through: "hole", at: { along: expect.closeTo(22) } });
    expect(walls.wayOut(left(GARDEN_FROM + 2), "person").through).toBe("opening");
  });

  it("holds against the board: they slide down and are back all the same", () => {
    office.arrange({ moved: { "desk-1": { x: 0, z: -3, facing: 0 } }, holes: [] });
    office.sync(listOf(agent("a")), { atOnce: true });
    standBeside("a", 0, 0.8);
    office.kick();
    run(5);
    expect(whatHappened()).toEqual(["swing", "hit", "splat", "back"]);
    expect(office.breaches).toEqual([]);
  });
});

describe("your revolver", () => {
  const aimAt = (id: string, from: number) => {
    const { position, facing } = office.people.get(id)!;
    // `from` is 0 behind them and half a turn in front of them.
    const at = facing + Math.PI + from;
    office.you.standAt({ x: position.x + Math.sin(at) * 2, z: position.z + Math.cos(at) * 2, facing: at + Math.PI });
  };
  beforeEach(() => office.sync(listOf(agent("a")), { atOnce: true }));

  it("only fires once it is drawn, and then your hands and feet are taken", () => {
    office.fire();
    run(1);
    expect(whatHappened()).toEqual([]);
    office.draw();
    expect([office.you.pose, office.targetWithinReach(), office.pieceWithinReach()]).toEqual(["aim", false, null]);
    office.kick();
    run(1);
    expect(whatHappened()).toEqual(["draw"]);
    office.draw();
    expect(office.you.pose).toBe("stand");
  });

  it("shows who is a robot, and they start up again on their chair", () => {
    office.draw();
    aimAt("a", 0);
    expect(office.targetInSight()).toBe(true);
    office.fire();
    run(0.3);
    expect([office.you.pose, office.people.get("a")!.pose]).toEqual(["shoot", "glitch-seated"]);
    run(1);
    expect(office.people.get("a")!.mishap!.size).toBe(0);
    run(1.5);
    const a = office.people.get("a")!;
    expect([a.pose, a.position]).toEqual(["reboot", { x: a.place.spot.x, z: a.place.spot.z }]);
    run(3);
    expect(a.pose).toBe("type");
    expect(whatHappened()).toEqual(["draw", "bang", "zap", "pop", "reboot"]);
    expect(happened).toContainEqual(expect.objectContaining({ what: "zap", isFromBehind: true }));
  });

  it("knows whether they saw it coming", () => {
    office.draw();
    aimAt("a", Math.PI);
    office.fire();
    run(0.3);
    expect(happened).toContainEqual(expect.objectContaining({ what: "zap", isFromBehind: false }));
  });

  it("breaks a window once, and leaves a wall alone", () => {
    office.draw();
    office.you.standAt({ x: WINDOWS[2]!.x, z: -4, facing: Math.PI });
    office.fire();
    run(1);
    office.fire();
    run(1);
    office.you.standAt({ x: ROOM.maxX - 2, z: 0, facing: Math.PI / 2 });
    office.fire();
    run(1);
    expect(whatHappened()).toEqual(["draw", "bang", "glass-breaks", "bang", "ping", "bang", "ping"]);
    expect(office.breaches).toHaveLength(1);
  });
});

describe("the walls", () => {
  const atLeftWall = () => office.you.standAt({ x: ROOM.minX + 0.6, z: 3, facing: -Math.PI / 2 });

  it("get a hole from your foot, and are whole again after some hammering", () => {
    atLeftWall();
    office.kick();
    run(1.2);
    expect(whatHappened()).toEqual(["swing", "wall-breaks"]);
    expect(office.brokenWithinReach()).toBe("wall");
    office.repair();
    run(1.4);
    expect(office.breaches[0]!.open).toBeLessThan(0.5);
    run(1.2);
    expect(office.breaches).toEqual([]);
    expect(whatHappened().slice(2)).toEqual(["hammer", "hammer", "hammer", "repaired"]);
  });

  it("are as the office's books say, whatever is going on", () => {
    const hole = { id: "right:1", wall: "right", along: 1, shape: "person" } as const;
    office.arrange({ moved: {}, holes: [hole] });
    office.you.standAt({ x: ROOM.maxX - 0.6, z: 1, facing: Math.PI / 2 });
    office.repair();
    run(0.7);
    office.arrange({ moved: {}, holes: [hole] });
    expect(office.breaches[0]!.open).toBeLessThan(1);
    office.arrange({ moved: {}, holes: [] });
    expect(office.breaches).toEqual([]);
  });
});
