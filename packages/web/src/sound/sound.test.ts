import type { Agent } from "@office/core";
import { beforeEach, describe, expect, it } from "vitest";
import { DOORS, ROOM, STATIONS } from "../simulation/floorPlan.ts";
import { OfficeSimulation } from "../simulation/officeSimulation.ts";
import { CallForYou } from "./callForYou.ts";
import { RoomSounds } from "./roomSounds.ts";
import type { Play, SoundName } from "./sounds.ts";
import { TimerBell } from "./timerBell.ts";

const agent = (id: string, change: Partial<Agent> = {}): Agent => ({
  id, source: "t", name: id, leadId: null, projectId: null, project: null, model: null, state: "working",
  since: "1", createdAt: id, signedOffAt: null, hidden: false, reachable: true, url: null, ...change,
});
const listOf = (...agents: Agent[]) => new Map(agents.map((one) => [one.id, one]));

let heard: { sound: SoundName; volume: number; side: number }[];
const play: Play = (sound, { volume = 1, side = 0 } = {}) => void heard.push({ sound, volume, side });
const count = (sound: SoundName) => heard.filter((one) => one.sound === sound).length;

beforeEach(() => {
  heard = [];
});

describe("the room", () => {
  let office: OfficeSimulation;
  let sounds: RoomSounds;
  const run = (seconds: number, x = 0) => {
    for (let step = 0; step < seconds * 20; step++) {
      office.update(0.05, { x, z: 0 });
      sounds.update(0.05, office.takeHappenings());
    }
  };

  beforeEach(() => {
    office = new OfficeSimulation(() => 0.99);
    office.settle([{ source: "t", half: "left", isAwake: true }]);
    sounds = new RoomSounds(office, play);
  });

  it("is quiet when nobody moves", () => {
    office.sync(listOf(agent("a"), agent("b", { state: "waiting" })), { atOnce: true });
    run(10);
    expect(heard).toEqual([]);
  });

  it("has a footstep for every stride of yours", () => {
    run(2, 1);
    expect(count("step")).toBeGreaterThanOrEqual(4);
    expect(count("step")).toBeLessThanOrEqual(6);
  });

  it("lets you hear the door once when somebody comes in, softer from further away", () => {
    office.you.position = { x: 0, z: -2.6 };
    office.sync(listOf(agent("a")), { atOnce: false });
    run(20);
    expect([count("door-open"), count("door-close")]).toEqual([1, 1]);
    const far = heard.find(({ sound }) => sound === "door-open")!;
    expect(far.side).toBeLessThan(0);

    office.you.position = { x: DOORS.left.x, z: ROOM.minZ + 1 };
    office.sync(listOf(), { atOnce: false });
    run(20);
    expect(heard.findLast(({ sound }) => sound === "door-open")!.volume).toBeGreaterThan(far.volume * 2);
  });

  it("lets you hear work only from close by, because it goes on all day", () => {
    office.assign({ a: "build" });
    office.sync(listOf(agent("a")), { atOnce: true });
    const { x, z } = office.people.get("a")!.position;
    const atWork = () => count("hammer") + count("saw") + count("crackle");
    office.you.position = { x: x + 6, z: z - 6 };
    run(10);
    expect(atWork()).toBe(0);
    office.you.position = { x: x + 1, z: z + 1 };
    run(10);
    expect(atWork()).toBeGreaterThan(3);
  });

  it("goes boing whenever somebody comes down on the trampoline", () => {
    office.stock({ owned: ["break-room", "garden", "trampoline"], earned: 0 });
    const { at } = office.layout.uses.find(({ piece }) => piece === "trampoline")!;
    office.you.standAt({ ...at, x: at.x + 0.3 });
    office.use();
    run(8);
    expect(count("boing")).toBeGreaterThan(3);
  });

  it("rustles at the board and rattles twice at the cabinet", () => {
    office.you.position = { ...STATIONS.board };
    office.sync(listOf(agent("a")), { atOnce: true });
    run(0.1);
    office.sync(listOf(agent("a", { state: "finished" })), { atOnce: false });
    office.bringToCabinet("a");
    run(40);
    expect([count("paper"), count("drawer")]).toEqual([1, 2]);
  });
});

describe("a kick", () => {
  it("sounds like a cartoon, from the first swing to the pop on the chair", () => {
    const office = new OfficeSimulation(() => 0.99);
    const sounds = new RoomSounds(office, play);
    office.sync(listOf(agent("a")), { atOnce: true });
    office.update(0.05, { x: 0, z: 0 });
    const { x, z } = office.people.get("a")!.position;
    office.you.position = { x: x + 0.9, z };
    office.kick();
    for (let step = 0; step < 160; step++) {
      office.update(0.05, { x: 0, z: 0 });
      sounds.update(0.05, office.takeHappenings());
    }
    expect(heard.map(({ sound }) => sound).slice(0, 3)).toEqual(["whoosh", "punch", "whistle-up"]);
    expect(count("pop")).toBe(1);
  });
});

describe("the timer", () => {
  it("rings when it starts and when it's over, not for how you find it", () => {
    const over = { kind: "focus", about: null, startedAt: "1", endsAt: "2", isOver: true } as const;
    new TimerBell(play).hear(over);
    expect(heard).toEqual([]);
    const bell = new TimerBell(play);
    bell.hear(null);
    bell.hear({ ...over, isOver: false });
    bell.hear({ ...over, isOver: false, endsAt: "3" });
    bell.hear({ ...over, endsAt: "3" });
    bell.hear({ ...over, endsAt: "3" });
    expect(heard.map(({ sound }) => sound)).toEqual(["timer-start", "timer-over"]);
  });
});

describe("the call for you", () => {
  it("rings once when a lead gets stuck, not for what you find and not for helpers", () => {
    const call = new CallForYou(play);
    call.hear([agent("a", { state: "waiting" }), agent("b")], false);
    call.hear([agent("a", { state: "waiting" }), agent("b"), agent("h", { leadId: "b", state: "waiting" })], false);
    expect(heard).toEqual([]);
    call.hear([agent("a", { state: "waiting" }), agent("b", { state: "failed" })], false);
    call.hear([agent("a", { state: "waiting" }), agent("b", { state: "failed" })], false);
    expect(count("needs-you")).toBe(1);
    call.hear([agent("a"), agent("b")], false);
    call.hear([agent("a", { state: "waiting" }), agent("b")], false);
    expect(count("needs-you")).toBe(2);
  });

  it("waits while you focus, and doesn't make up for it afterwards", () => {
    const call = new CallForYou(play);
    call.hear([agent("a")], true);
    call.hear([agent("a", { state: "waiting" })], true);
    call.hear([agent("a", { state: "waiting" })], false);
    expect(heard).toEqual([]);
  });
});
