import type { Agent } from "@office/core";
import { beforeEach, describe, expect, it } from "vitest";
import { AT_DOORS, CORRIDORS, DOORS, FILING_SPOTS, POSTING_SPOTS, ROOM, STATIONS, builtInUpTo, walkableUpTo } from "./floorPlan.ts";
import type { Focus } from "./focus.ts";
import { layOut, obstaclesIn } from "./furniture.ts";
import { contains, distance } from "./geometry.ts";
import { OfficeSimulation } from "./officeSimulation.ts";
import { GESTURES, type Pose } from "./pose.ts";
import type { TeamInRoom } from "./teamHalves.ts";
import { WalkingGrid } from "./walkingGrid.ts";

const STILL = { x: 0, z: 0 };
const AS_BUILT = layOut({});
const DESKS = AS_BUILT.desks;
const agent = (id: string, change: Partial<Agent> = {}): Agent => ({
  id, source: "t", name: id, leadId: null, projectId: null, project: null, model: null, state: "working",
  since: "1", createdAt: id, signedOffAt: null, hidden: false, reachable: true, url: null, ...change,
});
const team = (source: string, half: TeamInRoom["half"] = "left", isAwake = true): TeamInRoom => ({ source, half, isAwake });
const listOf = (...agents: Agent[]) => new Map(agents.map((one) => [one.id, one]));

/** Nobody fidgets for as long as these tests take, unless they ask for it. */
const CALM = () => 0.99;

let office: OfficeSimulation;
const run = (seconds: number) => {
  for (let step = 0; step < seconds * 20; step++) office.update(0.05, STILL);
};
const person = (id: string) => office.people.get(id)!;
/** Every pose somebody goes through, once for each time they change. */
const posesOf = (id: string, seconds: number): Pose[] => {
  const poses: Pose[] = [];
  for (let step = 0; step < seconds * 20 && office.people.has(id); step++) {
    if (person(id).pose !== poses.at(-1)) poses.push(person(id).pose);
    office.update(0.05, STILL);
  }
  return poses;
};

beforeEach(() => {
  office = new OfficeSimulation(CALM);
  office.settle([team("t")]);
});

describe("coming and going", () => {
  it("finds everybody at work when you walk in", () => {
    office.sync(listOf(agent("a"), agent("b", { state: "finished" })), { atOnce: true });
    expect(person("a").position).toMatchObject({ x: DESKS[0]!.leadSeat.x, z: DESKS[0]!.leadSeat.z });
    expect([person("a").pose, person("b").pose]).toEqual(["type", "lean-back"]);
    expect(office.notesOnTheWay()).toEqual([]);
  });

  it("brings a helper in through the door to the lead's desk, and out again after reporting", () => {
    const lead = agent("a");
    office.sync(listOf(lead), { atOnce: true });
    office.sync(listOf(lead, agent("h", { leadId: "a" })), { atOnce: false });
    expect(distance(person("h").position, CORRIDORS.left)).toBe(0);
    run(1);
    expect([office.isDoorOpen("left"), office.isDoorOpen("right")]).toEqual([true, false]);
    run(20);
    expect(person("h").pose).toBe("type");
    expect(person("h").place).toMatchObject({ desk: 0, seated: true });

    office.sync(listOf(lead), { atOnce: false });
    run(4);
    expect(distance(person("h").position, DESKS[0]!.reporting)).toBeLessThan(0.1);
    expect(posesOf("h", 20)).toEqual(["walk", "talk", "walk"]);
    expect(office.people.has("h")).toBe(false);
  });

  it("turns a helper around who is called back on the way out", () => {
    const list = listOf(agent("a"), agent("h", { leadId: "a" }));
    office.sync(list, { atOnce: true });
    office.sync(listOf(agent("a")), { atOnce: false });
    run(5);
    office.sync(list, { atOnce: false });
    run(25);
    expect(person("h").pose).toBe("type");
  });
});

describe("notes", () => {
  it("are carried to the board by whoever needs you", () => {
    office.sync(listOf(agent("a")), { atOnce: true });
    office.sync(listOf(agent("a", { state: "waiting" })), { atOnce: false });
    expect(office.notesOnTheWay()).toEqual(["a"]);
    expect(person("a").inHand).toBe("note");
    expect(posesOf("a", 30)).toEqual(["carry", "post", "walk", "raise-hand"]);
    expect(office.notesOnTheWay()).toEqual([]);
  });

  it("come after some yelling when something failed", () => {
    office.sync(listOf(agent("a")), { atOnce: true });
    office.sync(listOf(agent("a", { state: "failed" })), { atOnce: false });
    expect(posesOf("a", 30).slice(0, 3)).toEqual(["yell", "carry", "post"]);
  });

  it("are dropped when the agent goes back to work first", () => {
    office.sync(listOf(agent("a")), { atOnce: true });
    office.sync(listOf(agent("a", { state: "waiting" })), { atOnce: false });
    run(1);
    office.sync(listOf(agent("a")), { atOnce: false });
    expect(office.notesOnTheWay()).toEqual([]);
    run(10);
    expect(person("a").pose).toBe("type");
  });
});

describe("recommendations", () => {
  it("are brought to the cabinet after the note, and the drawer is open meanwhile", () => {
    office.sync(listOf(agent("a")), { atOnce: true });
    office.bringToCabinet("a");
    office.sync(listOf(agent("a", { state: "finished" })), { atOnce: false });
    expect(person("a").deliveries.size).toBe(2);
    const spot = person("a").deliveries.get("paper")!;
    let openFor = 0;
    for (let step = 0; step < 800; step++) {
      office.update(0.05, STILL);
      if (!office.isFilingAt(spot)) continue;
      openFor += 0.05;
      expect(distance(person("a").position, spot)).toBeLessThan(0.1);
      expect(office.notesOnTheWay()).toEqual([]);
      expect(person("a").inHand).toBe(openFor < GESTURES.file / 2 ? "paper" : openFor > GESTURES.file * 0.6 ? null : person("a").inHand);
    }
    expect(openFor).toBeCloseTo(GESTURES.file, 0);
    expect(person("a").pose).toBe("lean-back");
  });

  it("still get there when the agent goes back to work", () => {
    office.sync(listOf(agent("a")), { atOnce: true });
    office.sync(listOf(agent("a", { state: "finished" })), { atOnce: false });
    office.bringToCabinet("a");
    run(1);
    office.sync(listOf(agent("a")), { atOnce: false });
    const poses = posesOf("a", 40);
    expect(poses).toContain("file");
    expect(poses).not.toContain("post");
    expect(poses.at(-1)).toBe("type");
  });

  it("of somebody who already left need no walk", () => {
    office.bringToCabinet("gone");
    expect(office.people.size).toBe(0);
  });
});

describe("small habits", () => {
  it("come and go at the desk, but never while a hand is up", () => {
    office = new OfficeSimulation(() => 0);
    office.sync(listOf(agent("a"), agent("b", { state: "waiting" })), { atOnce: true });
    expect(posesOf("a", 60)).toEqual(["type", "stretch-seated", "type", "stretch-seated", "type"]);
    expect(person("b").pose).toBe("raise-hand");
    expect(person("a").isSeated).toBe(true);
  });

  it("are yours too when you stand around, until you walk", () => {
    office = new OfficeSimulation(() => 0);
    run(26);
    expect(office.you.pose).toBe("stretch");
    for (let step = 0; step < 10; step++) office.update(0.05, { x: 1, z: 0 });
    expect(office.you.pose).toBe("run");
  });
});

describe("an empty office", () => {
  const { desks } = AS_BUILT;
  const standBehind = (desk: number) => office.you.standAt(desks[desk]!.reporting);
  const sitAt = (desk: number): Focus => ({ on: "free-desk", desk, half: desk < 6 ? "left" : "right" });
  beforeEach(() => office.settle([]));

  it("has both doors locked, and lets you connect a team at either", () => {
    for (const half of ["left", "right"] as const) {
      office.you.position = { ...AT_DOORS[half] };
      expect(office.withinReach()).toEqual({ on: "connect", half });
      expect(office.isDoorOpen(half)).toBe(false);
    }
  });

  it("offers nothing before it knows who works here", () => {
    office = new OfficeSimulation(CALM);
    standBehind(0);
    expect(office.withinReach()).toBeNull();
    office.you.position = { ...AT_DOORS.left };
    expect(office.withinReach()).toBeNull();
  });

  it("lets you do that from every desk, but not from one that burns or has lost its computer", () => {
    for (const desk of desks.keys()) {
      standBehind(desk);
      expect(office.withinReach()).toEqual(sitAt(desk));
    }
    standBehind(0);
    office.lightDesk();
    run(1);
    expect(office.isFree(0)).toBe(false);
    standBehind(4);
    office.grabComputer();
    expect(office.withinReach()).toBeNull();
    office.putComputerBack();
    run(1);
    expect(office.isFree(4)).toBe(true);
  });

  it("gives you the chair and the keyboard, and puts you back where you stood", () => {
    const before = { ...office.you.position };
    office.attendTo(sitAt(0));
    expect([office.you.pose, office.yourDesk, distance(office.you.position, desks[0]!.leadSeat)]).toEqual(["type", 0, 0]);
    office.attendTo(sitAt(7));
    expect([office.yourDesk, distance(office.you.position, desks[7]!.leadSeat)]).toEqual([7, 0]);
    office.attendTo({ on: "room" });
    expect([office.you.pose, office.yourDesk, distance(office.you.position, before)]).toEqual(["stand", null, 0]);
    office.attendTo(sitAt(0));
    office.attendTo({ on: "meeting" });
    expect([office.you.pose, office.yourDesk, distance(office.you.position, AS_BUILT.meetingTable.head)]).toEqual(["sit", null, 0]);
  });

  it("lets you stop whatever you were doing to sit down", () => {
    standBehind(0);
    office.kick();
    office.attendTo(sitAt(0));
    expect(office.you.pose).toBe("type");
  });

  it("takes you along when somebody moves the desk you sit at", () => {
    office.attendTo(sitAt(0));
    office.arrange({ moved: { "desk-1": { x: -9, z: 6, facing: 0 } }, holes: [] });
    expect(office.layout.desks[0]!.leadSeat).not.toEqual(desks[0]!.leadSeat);
    expect(distance(office.you.position, office.layout.desks[0]!.leadSeat)).toBe(0);
  });

  it("frees the chair as soon as a team has that side", () => {
    standBehind(0);
    office.attendTo(sitAt(0));
    office.settle([team("t")]);
    office.sync(listOf(agent("a")), { atOnce: false });
    run(20);
    expect([office.you.pose, office.yourDesk]).toEqual(["stand", null]);
    expect([person("a").place.desk, person("a").pose]).toEqual([0, "type"]);
    expect(distance(office.you.position, person("a").position)).toBeGreaterThan(0.4);
  });

  it("keeps the desks of the other side free once the first team is in, unless somebody sits there", () => {
    office.settle([team("t")]);
    expect([office.isFree(0), office.isFree(6)]).toEqual([false, true]);
    office.sync(listOf(...Array.from({ length: 7 }, (_, index) => agent(`a${index}`))), { atOnce: true });
    expect([office.isFree(6), office.isFree(7)]).toEqual([false, true]);
    office.settle([team("t"), team("mac", "right")]);
    expect(desks.some((_, desk) => office.isFree(desk))).toBe(false);
  });

  it("lets the first team in on the right just as well", () => {
    office.settle([team("t", "right")]);
    expect([office.isFree(0), office.isFree(6)]).toEqual([true, false]);
    office.sync(listOf(agent("a")), { atOnce: false });
    expect(distance(person("a").position, CORRIDORS.right)).toBe(0);
    expect(person("a").place.desk).toBe(6);
  });
});

describe("two teams", () => {
  const pc = (id: string) => agent(id, { source: "pc" });
  const mac = (id: string, change: Partial<Agent> = {}) => agent(id, { source: "mac", ...change });
  const deskOf = (id: string) => person(id).place.desk;
  beforeEach(() => office.settle([team("pc"), team("mac", "right")]));

  it("have a side of the room each, and a door", () => {
    office.sync(listOf(pc("a"), mac("m")), { atOnce: true });
    expect([deskOf("a"), deskOf("m")]).toEqual([0, 6]);
    expect([person("a").position.x < -5, person("m").position.x > 5]).toEqual([true, true]);
    office.sync(listOf(pc("a"), mac("m"), mac("n")), { atOnce: false });
    expect(distance(person("n").position, CORRIDORS.right)).toBe(0);
    run(1);
    expect([office.isDoorOpen("left"), office.isDoorOpen("right")]).toEqual([false, true]);
  });

  it("fill the couch before they take a desk of the others", () => {
    const many = Array.from({ length: 10 }, (_, index) => pc(`p${index}`));
    office.sync(listOf(...many), { atOnce: true });
    expect(many.map(({ id }) => deskOf(id))).toEqual([0, 1, 2, 3, 4, 5, null, null, null, 11]);
  });

  it("sleep at their desks while their computer does", () => {
    office.sync(listOf(pc("a"), mac("m")), { atOnce: true });
    office.settle([team("pc"), team("mac", "right", false)]);
    expect([person("a").pose, person("m").pose]).toEqual(["type", "sleep"]);
    office.settle([team("pc"), team("mac", "right")]);
    expect(person("m").pose).toBe("type");
  });

  it("have the right door locked while there is only one, and you never leave through either", () => {
    office.you.position = { ...AT_DOORS.right };
    expect(office.withinReach()).toBeNull();
    office.settle([team("pc")]);
    expect(office.withinReach()).toEqual({ on: "connect", half: "right" });
    expect(office.isDoorOpen("right")).toBe(false);
    office.you.position = { ...AT_DOORS.left };
    expect(office.withinReach()).toBeNull();
    office.you.position = { x: DOORS.left.x, z: ROOM.minZ + 1 };
    for (let step = 0; step < 60; step++) office.update(0.05, { x: 0, z: -1 });
    expect(office.isDoorOpen("left")).toBe(true);
    expect(office.you.position.z).toBeGreaterThan(ROOM.minZ);
  });

  describe("in a meeting", () => {
    const { head, seats } = AS_BUILT.meetingTable;
    const isAtTable = (id: string) => seats.some((seat) => distance(seat, person(id).position) < 0.01);
    beforeEach(() => {
      office.you.position = { ...head };
      office.sync(listOf(pc("a"), agent("h", { source: "pc", leadId: "a" }), mac("m"), mac("w", { state: "waiting" })), { atOnce: true });
    });

    it("come to the table, all of them or one side, and go back when it's over", () => {
      office.attendTo({ on: "meeting" });
      expect([office.you.pose, distance(office.you.position, head)]).toEqual(["sit", 0]);
      office.callMeeting(null);
      run(15);
      expect(["a", "m", "w"].map(isAtTable)).toEqual([true, true, true]);
      expect(["a", "h", "m", "w"].map((id) => person(id).pose)).toEqual(["sit", "type", "sit", "raise-hand"]);
      office.callMeeting("mac");
      run(15);
      expect(["a", "m", "w"].map(isAtTable)).toEqual([false, true, true]);
      expect(person("a").pose).toBe("type");
      office.endMeeting();
      run(15);
      expect(["m", "w"].map((id) => distance(person(id).position, person(id).place.spot))).toEqual([0, 0]);
    });

    it("tell you something when you ask, and still bring their note to the board", () => {
      office.callMeeting(null);
      run(15);
      office.letReport("a");
      expect(posesOf("a", 5)).toEqual(["report", "sit"]);
      office.sync(listOf(pc("a"), agent("h", { source: "pc", leadId: "a" }), mac("m", { state: "finished" }), mac("w", { state: "waiting" })), { atOnce: false });
      expect(posesOf("m", 30)).toEqual(["carry", "post", "walk", "lean-back"]);
      expect(isAtTable("m")).toBe(true);
    });

    it("leave whoever sleeps alone, and go back to work when you walk away", () => {
      office.settle([team("pc"), team("mac", "right", false)]);
      office.callMeeting(null);
      run(1);
      expect([person("a").pose, person("m").pose]).toEqual(["walk", "sleep"]);
      office.you.position = { x: 9, z: -4 };
      run(1);
      expect(office.isMeetingOn).toBe(false);
    });

    it("have a place each, however many there are", () => {
      const many = Array.from({ length: 24 }, (_, index) => mac(`x${index}`));
      office.sync(listOf(...many), { atOnce: true });
      office.callMeeting(null);
      run(40);
      expect(new Set(many.map(({ id }) => JSON.stringify(person(id).position))).size).toBe(24);
    });
  });
});

describe("the room", () => {
  it("has a seat of their own for everybody, up to a full house", () => {
    const leads = Array.from({ length: 21 }, (_, index) => agent(`l${index}`));
    const helpers = Array.from({ length: 10 }, (_, index) => agent(`h${index}`, { leadId: "l0" }));
    office.sync(listOf(...leads, ...helpers), { atOnce: true });
    const spots = [...office.people.values()].map(({ place }) => place.spot);
    expect(new Set(spots).size).toBe(31);
  });

  it("can be crossed from the door to every place people go, without walking through furniture", () => {
    const obstacles = [...builtInUpTo(ROOM.maxZ), ...obstaclesIn(AS_BUILT)];
    const grid = new WalkingGrid(walkableUpTo(ROOM.maxZ), obstacles, CORRIDORS.left);
    const { head, seats, standing } = AS_BUILT.meetingTable;
    const places = [CORRIDORS.right, head, ...seats, ...standing, ...DESKS.flatMap(({ leadSeat, helperSeats, reporting }) => [leadSeat, ...helperSeats, reporting]), ...POSTING_SPOTS, ...FILING_SPOTS, ...Object.values(STATIONS)];
    for (const place of places) {
      const path = grid.path(CORRIDORS.left, place);
      expect(path.length).toBeGreaterThan(1);
      const corners = path.slice(0, -1);
      expect(corners.some((corner) => obstacles.some((block) => contains(block, corner)))).toBe(false);
    }
  });

  it("lets you walk but not through a wall or a desk", () => {
    office.you.position = { x: 0, z: -2.6 };
    for (let step = 0; step < 400; step++) office.update(0.05, { x: 0, z: 1 });
    expect(office.you.position.z).toBeLessThan(AS_BUILT.meetingTable.at.z);
    for (let step = 0; step < 400; step++) office.update(0.05, { x: 1, z: 0 });
    expect(office.you.position.x).toBeLessThan(ROOM.maxX);
  });

  it("offers what is near you", () => {
    office.sync(listOf(agent("a"), agent("b")), { atOnce: true });
    office.you.position = { ...STATIONS.board };
    expect(office.withinReach()).toEqual({ on: "board" });
    office.you.position = { x: DESKS[1]!.at.x, z: DESKS[1]!.at.z + 1.6 };
    expect(office.withinReach()).toEqual({ on: "talk", leadId: "b" });
    office.you.position = { x: 0, z: 2.2 };
    expect(office.withinReach()).toEqual({ on: "meeting" });
    office.you.position = { x: 5.5, z: 2 };
    expect(office.withinReach()).toBeNull();
  });
});
