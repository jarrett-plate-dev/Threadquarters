import { GOOD_IDS, ROCKET_PRICE, type Agent, type WorkKind } from "@office/core";
import { beforeEach, describe, expect, it } from "vitest";
import { distance, distanceToBlock } from "./geometry.ts";
import type { Happening } from "./happenings.ts";
import { OfficeSimulation } from "./officeSimulation.ts";
import { PIECES, type Purpose } from "./pieces.ts";
import type { Pose } from "./pose.ts";

const STILL = { x: 0, z: 0 };
const NOW = Date.parse("2026-01-01T12:00:00Z");
const agent = (id: string, change: Partial<Agent> = {}): Agent => ({
  id, source: "t", name: id, leadId: null, projectId: null, project: null, model: null, state: "working",
  since: "2026-01-01T11:59:00Z", createdAt: id, signedOffAt: null, hidden: false, reachable: true, url: null, ...change,
});
const listOf = (...agents: Agent[]) => new Map(agents.map((one) => [one.id, one]));
/** Always the same numbers, in no order you would see. */
const repeatable = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

let office: OfficeSimulation;
let happened: Happening[];
const run = (seconds: number, steering = STILL, each = () => {}) => {
  for (let step = 0; step < seconds * 20; step++) {
    office.update(0.05, steering);
    each();
  }
  happened.push(...office.takeHappenings());
};
const person = (id: string) => office.people.get(id)!;
/** What they are at, by what the piece is there for. */
const placeOf = (id: string) => {
  const use = office.layout.uses.find(({ at }) => distance(at, person(id).position) < 0.01);
  return use ? { piece: use.piece, for: use.for } : null;
};
const isAtTheirDesk = (id: string) => distance(person(id).position, person(id).place.spot) < 0.01;

beforeEach(() => {
  office = new OfficeSimulation(repeatable(7), () => NOW);
  happened = [];
});

describe("work has its own place", () => {
  it("for each kind, and at the desk for anything else", () => {
    office.sync(listOf(agent("r"), agent("b"), agent("t"), agent("w")), { atOnce: true });
    office.assign({ r: "research", b: "build", t: "test" });
    expect(["r", "b", "t", "w"].map((id) => person(id).pose)).toEqual(["walk", "walk", "walk", "type"]);
    run(25);
    expect(["r", "b", "t"].map((id) => placeOf(id)?.for)).toEqual(["research", "build", "test"]);
    office.assign({ r: "build" });
    run(25);
    expect(placeOf("r")?.for).toBe("build");
    expect(["b", "t"].map(isAtTheirDesk)).toEqual([true, true]);
  });

  it("where you find them at once when you walk in", () => {
    office.assign({ a: "test" });
    office.sync(listOf(agent("a")), { atOnce: true });
    expect(placeOf("a")?.for).toBe("test");
  });

  it("with a spot for each, helpers as well, and those who come too late stay at their desk", () => {
    const helpers = Array.from({ length: 14 }, (_, index) => agent(`h${index}`, { leadId: "a" }));
    office.assign(Object.fromEntries([...helpers, agent("a")].map(({ id }) => [id, "build" as WorkKind])));
    office.sync(listOf(agent("a"), ...helpers), { atOnce: true });
    const there = [...office.people.keys()].filter((id) => placeOf(id)?.for === "build");
    expect(there.length).toBe(office.layout.uses.filter((use) => use.for === "build").length);
    expect(new Set(there.map((id) => JSON.stringify(person(id).position))).size).toBe(there.length);
    expect(office.people.size - there.length).toBe(4);
  });

  it("at one spot after the other, so there is something to see", () => {
    office.assign({ a: "build", h: "build" });
    office.sync(listOf(agent("a"), agent("h", { leadId: "a" })), { atOnce: true });
    const seen = { a: new Set<string>(), h: new Set<string>() };
    run(140, STILL, () => {
      for (const id of ["a", "h"] as const) if (person(id).isSettled) seen[id].add(placeOf(id)?.piece ?? "");
    });
    expect([seen.a.size > 1, seen.h.size > 1]).toEqual([true, true]);
  });

  it("where they stay while you talk to them", () => {
    office.assign({ a: "research" });
    office.sync(listOf(agent("a")), { atOnce: true });
    office.attendTo({ on: "talk", leadId: "a" });
    const { position } = person("a");
    run(200, STILL, () => expect(person("a").position).toEqual(position));
  });

  it("until they need you: then the note comes first, and then their desk", () => {
    office.assign({ a: "build" });
    office.sync(listOf(agent("a")), { atOnce: true });
    office.sync(listOf(agent("a", { state: "waiting" })), { atOnce: false });
    expect(person("a").pose).toBe("carry");
    run(40);
    expect([isAtTheirDesk("a"), person("a").pose]).toEqual([true, "raise-hand"]);
  });

  it("and they come from there when you call, and go back afterwards", () => {
    office.assign({ a: "build" });
    office.sync(listOf(agent("a")), { atOnce: true });
    office.attendTo({ on: "meeting" });
    office.callMeeting(null);
    run(20);
    expect(person("a").pose).toBe("sit");
    office.endMeeting();
    run(20);
    expect(placeOf("a")?.for).toBe("build");
  });

  it("while you can still talk to them at their desk or where they are", () => {
    office.assign({ a: "build" });
    office.sync(listOf(agent("a")), { atOnce: true });
    office.you.standAt(office.layout.desks[0]!.reporting);
    expect(office.withinReach()).toEqual({ on: "talk", leadId: "a" });
    const { x, z } = person("a").position;
    office.you.standAt({ x: x + 0.4, z: z - 0.4, facing: 0 });
    expect(office.withinReach()).toEqual({ on: "talk", leadId: "a" });
  });
});

describe("breaks", () => {
  /** Everything somebody does in this time, apart from sitting at their desk. */
  const doneBy = (id: string, seconds: number) => {
    const done = new Set<Purpose>();
    run(seconds, STILL, () => {
      const place = person(id).isSettled ? placeOf(id) : null;
      if (place) done.add(place.for);
    });
    return done;
  };

  it("are for whoever is done, all day long", () => {
    office.sync(listOf(agent("a", { state: "finished" })), { atOnce: true });
    expect(doneBy("a", 400)).toEqual(new Set(["fun"]));
  });

  it("end in bed for somebody who has had nothing to do for too long", () => {
    office.sync(listOf(agent("a", { state: "idle", since: "2026-01-01T08:00:00Z" })), { atOnce: true });
    const poses = new Set<Pose>();
    let highest = 0;
    run(120, STILL, () => {
      poses.add(person("a").pose);
      highest = Math.max(highest, person("a").height);
    });
    expect(poses).toContain("lie");
    expect(highest).toBeCloseTo(0.5);
  });

  it("are never for whoever needs you, and rare at work", () => {
    office.sync(listOf(agent("w", { state: "waiting" }), agent("f", { state: "failed" }), agent("a")), { atOnce: true });
    run(140, STILL, () => expect(["w", "f", "a"].every(isAtTheirDesk)).toBe(true));
    expect(doneBy("a", 700).size).toBeGreaterThan(0);
  });

  it("are over the moment there is work", () => {
    office.sync(listOf(agent("a", { state: "finished" })), { atOnce: true });
    for (let step = 0; step < 4000 && !person("a").pastime; step++) office.update(0.05, STILL);
    office.assign({ a: "test" });
    office.sync(listOf(agent("a")), { atOnce: false });
    expect(person("a").pastime).toBeNull();
    run(25);
    expect(placeOf("a")?.for).toBe("test");
  });

  it("wait while you talk to them", () => {
    office.sync(listOf(agent("a", { state: "finished" })), { atOnce: true });
    office.attendTo({ on: "talk", leadId: "a" });
    run(200, STILL, () => expect(isAtTheirDesk("a")).toBe(true));
  });

  it("take nobody's place, however many there are", () => {
    const many = Array.from({ length: 20 }, (_, index) => agent(`a${index}`, { state: "finished" }));
    office.stock({ owned: GOOD_IDS, earned: 0 });
    office.sync(listOf(...many), { atOnce: true });
    run(300, STILL, () => {
      const places = [...office.people.values()].map(({ pastime }) => pastime?.place).filter(Boolean);
      expect(new Set(places).size).toBe(places.length);
    });
  });
});

describe("you", () => {
  const goTo = (piece: string) => {
    const { at } = office.layout.uses.find((use) => use.piece === piece)!;
    office.you.standAt({ ...at, x: at.x + 0.3 });
  };

  it("use what there is, until you walk off or have had enough", () => {
    goTo("punching-bag");
    expect(office.usableWithinReach()).toEqual({ name: "punching bag", how: "use" });
    office.use();
    run(3);
    expect(office.doingAt("punching-bag")).toEqual([office.you.pose]);
    expect(office.usableWithinReach()?.how).toBe("get up");
    office.use();
    run(0.1);
    expect([office.you.pose, office.doingAt("punching-bag")]).toEqual(["stand", [null]]);
    goTo("bed-1");
    office.use();
    run(0.1);
    expect([office.you.pose, office.you.height]).toEqual(["lie", 0.5]);
    run(1, { x: 0, z: 1 });
    expect([office.you.pose, office.you.height]).toEqual(["run", 0]);
    const bed = { ...office.layout.spots.get("bed-1")!, width: 1, depth: 2 };
    expect(distanceToBlock(bed, office.you.position)).toBeGreaterThan(0);
  });

  it("don't get what somebody else has", () => {
    office.assign(Object.fromEntries(Array.from({ length: 11 }, (_, index) => [`a${index}`, "build" as WorkKind])));
    office.sync(listOf(...Array.from({ length: 11 }, (_, index) => agent(`a${index}`))), { atOnce: true });
    goTo("rocket");
    expect(office.usableWithinReach()).toBeNull();
  });
});

describe("what you buy", () => {
  it("falls from the ceiling, and was simply there when you come in later", () => {
    office.stock({ owned: ["arcade"], earned: 0 });
    expect([office.layout.spots.has("arcade"), office.heightOf("arcade")]).toEqual([true, 0]);
    office.stock({ owned: ["arcade", "statue"], earned: 0 });
    expect(office.heightOf("statue")).toBeGreaterThan(3);
    run(1);
    expect(office.heightOf("statue")).toBe(0);
    expect(happened).toEqual([expect.objectContaining({ what: "delivery", at: PIECES["statue"]!.at })]);
  });

  it("makes the room larger, and you can walk there", () => {
    office.you.standAt({ x: 8, z: 17, facing: 0 });
    run(2, { x: 0, z: 1 });
    expect(office.you.position.z).toBeLessThan(18);
    office.stock({ owned: ["break-room"], earned: 0 });
    run(2, { x: 0, z: 1 });
    expect(office.you.position.z).toBeGreaterThan(20);
  });

  it("builds a rocket on the side, which leaves when it's done", () => {
    office.stock({ owned: [], earned: ROCKET_PRICE * 1.9 });
    expect(office.rocket).toEqual({ progress: expect.closeTo(0.9), liftoff: null });
    office.stock({ owned: [], earned: ROCKET_PRICE * 2.1 });
    run(1);
    expect(office.rocket).toEqual({ progress: 1, liftoff: expect.closeTo(1) });
    run(7);
    expect(office.rocket).toEqual({ progress: expect.closeTo(0.1), liftoff: null });
    expect(happened.map(({ what }) => what)).toEqual(["liftoff"]);
  });
});

describe("pets", () => {
  const PETS = ["cat", "dog", "duck", "robot-vacuum", "dinosaur"] as const;
  const pet = (id: string) => office.pets.find((one) => one.id === id)!;

  it("walk around inside the office, not through the furniture", () => {
    office.stock({ owned: PETS, earned: 0 });
    // Or the dog has no reason to get up.
    office.you.standAt({ x: 0, z: 0, facing: 0 });
    const walls = { x: 0, z: 6, facing: 0, width: 34, depth: 24 };
    const roads = new Map(PETS.map((id) => [id, 0]));
    let before = new Map(office.pets.map(({ id, position }) => [id, position]));
    run(240, STILL, () => {
      for (const { id, position } of office.pets) {
        expect([id, distanceToBlock(walls, position)]).toEqual([id, 0]);
        roads.set(id, roads.get(id)! + distance(before.get(id)!, position));
      }
      before = new Map(office.pets.map(({ id, position }) => [id, position]));
    });
    for (const id of PETS) expect([id, roads.get(id)! > 3]).toEqual([id, true]);
  });

  it("come in close to you, and the dog stays there", () => {
    office.stock({ owned: [], earned: 0 });
    office.you.standAt({ x: 5.5, z: -2, facing: 0 });
    office.stock({ owned: ["dog"], earned: 0 });
    expect(distance(pet("dog").position, office.you.position)).toBeLessThan(4);
    office.you.standAt({ x: -6, z: 8, facing: 0 });
    run(12);
    expect(distance(pet("dog").position, office.you.position)).toBeLessThan(2.5);
    expect(pet("dog").mood).toBe("sits");
    run(40);
    expect(pet("dog").mood).toBe("sleeps");
  });

  it("like to be stroked", () => {
    office.stock({ owned: ["dog"], earned: 0 });
    run(20);
    const { x, z } = pet("dog").position;
    office.you.standAt({ x: x + 0.8, z, facing: 0 });
    expect(office.usableWithinReach()).toEqual({ name: "dog", how: "stroke" });
    office.use();
    run(0.5);
    expect([office.you.pose, pet("dog").mood]).toEqual(["stroke", "happy"]);
    run(4);
    expect(office.you.pose).toBe("stand");
    expect(pet("dog").mood).not.toBe("happy");
  });
});
