import { describe, expect, it } from "vitest";
import { isFinisher, landsAt, planBlows } from "./blows.ts";
import { FALLS, FINISHERS, MOVES } from "./fightMoves.ts";
import { APART, footworkFor } from "./footwork.ts";
import { distance } from "./geometry.ts";
import { RING } from "./ring.ts";
import { TestOffice, agent, dice, listOf } from "./testing/office.ts";

const AGENTS = ["a", "b", "c", "d"].map((id) => agent(id));

const until = (office: TestOffice, phase: string) => {
  for (let step = 0; step < 60 && office.simulation.fight?.phase !== phase; step++) office.run(0.5);
  expect(office.simulation.fight?.phase).toBe(phase);
};

describe("a fight", () => {
  it("brings everybody to the ring, ends with one of them being right, and lets them go back to work", () => {
    const office = new TestOffice({ agents: AGENTS, random: dice(5) });
    const { simulation } = office;
    expect(simulation.startFight("a", "b")).toBe(true);
    office.run(1);
    expect(simulation.people.get("c")!.pose).toBe("run");
    until(office, "fighting");
    office.run(1);
    expect(["a", "b"].map((id) => simulation.people.get(id)!.mishap !== null)).toEqual([true, true]);
    expect([simulation.people.get("c")!.pose, simulation.people.get("d")!.pose]).toEqual(["cheer", "cheer"]);
    until(office, "decided");
    const { winner, health } = simulation.fight!;
    expect([health[winner!]! > 0, health[winner === 0 ? 1 : 0]]).toEqual([true, 0]);
    expect(simulation.people.get(["a", "b"][winner!]!)!.pose).toBe("victory");
    const loser = simulation.people.get(["b", "a"][winner!]!)!;
    expect(loser.pose in FALLS).toBe(true);
    office.run(30);
    expect(simulation.fight).toBeNull();
    expect([...simulation.people.values()].map(({ pose }) => pose)).toEqual(["type", "type", "type", "type"]);
    expect(office.story.filter((what) => what !== "punch" && what !== "miss")).toEqual(["ring-lands", "bell", "knockout", "count", "count", "count", "victory", "back", "back"]);
  });

  it("puts them close enough for every blow to arrive", () => {
    const office = new TestOffice({ agents: AGENTS, random: dice(3) });
    const { simulation } = office;
    simulation.startFight("a", "b");
    until(office, "facing off");
    const arrived = () => office.story.filter((what) => what === "punch" || what === "miss" || what === "knockout").length;
    const apart: number[] = [];
    for (let step = 0; step < 3000 && simulation.fight?.phase !== "decided"; step++) {
      const before = arrived();
      office.run(1 / 60);
      if (arrived() === before) continue;
      const [red, blue] = ["a", "b"].map((id) => simulation.people.get(id)!.mishap!.position);
      apart.push(distance(red!, blue!));
    }
    expect(apart.length).toBeGreaterThanOrEqual(9);
    const reaches = Object.values(MOVES).map(({ reach }) => reach);
    expect(apart.every((metres) => reaches.some((reach) => Math.abs(reach - metres) < 0.08))).toBe(true);
  });

  it.each([1, 2, 3, 4, 5, 6])("lets nobody fall out of the ring (%i)", (seed) => {
    const office = new TestOffice({ agents: AGENTS, random: dice(seed) });
    const { simulation } = office;
    simulation.startFight("a", "b");
    until(office, "decided");
    const { at } = simulation.layout.ring;
    const down = simulation.people.get(["b", "a"][simulation.fight!.winner!]!)!.mishap!.position;
    // Hips. The head is up to a metre further.
    expect(Math.abs(down.z - at.z)).toBeLessThan(RING.depth / 2 - 0.9);
    expect(Math.abs(down.x - at.x)).toBeLessThan(RING.width / 2 - 0.5);
  });

  it("takes the place of the meeting table, and only for as long as it lasts", () => {
    const office = new TestOffice({ agents: AGENTS, random: dice(5) });
    const { simulation } = office;
    simulation.callMeeting(null);
    simulation.startFight("a", "b");
    expect([simulation.isMeetingOn, simulation.startFight("c", "d")]).toEqual([false, false]);
    simulation.callMeeting(null);
    expect(simulation.isMeetingOn).toBe(false);
    office.run(60);
    simulation.callMeeting(null);
    expect(simulation.isMeetingOn).toBe(true);
  });

  it("is off when one of them leaves", () => {
    const office = new TestOffice({ agents: AGENTS, random: dice(5) });
    const { simulation } = office;
    simulation.startFight("a", "b");
    until(office, "fighting");
    simulation.sync(listOf(...AGENTS.slice(1)), { atOnce: false });
    office.run(0.5);
    expect([simulation.fight, simulation.people.get("b")!.mishap]).toEqual([null, null]);
  });

  it("needs two who are there", () => {
    const { simulation } = new TestOffice({ agents: AGENTS });
    expect([simulation.startFight("a", "a"), simulation.startFight("a", "nobody"), simulation.fight]).toEqual([false, false, null]);
  });
});

describe("the blows", () => {
  it.each([1, 2, 3, 4, 5])("leave the winner standing (%i)", (seed) => {
    const blows = planBlows(1, dice(seed));
    const taken = (by: number) => blows.filter((blow) => blow.by === by).reduce((sum, { damage }) => sum + damage, 0);
    expect([taken(1), taken(0) < 100, blows.map(({ move }) => isFinisher(move)).lastIndexOf(false)]).toEqual([100, true, blows.length - 2]);
    expect(blows.every(({ at }, index) => index === 0 || at - blows[index - 1]!.at >= 1)).toBe(true);
  });

  it.each([1, 2, 3, 4, 5])("arrive, and send the last one down for good (%i)", (seed) => {
    const blows = planBlows(0, dice(seed));
    const [red, blue] = footworkFor(blows);
    for (const blow of blows) {
      const lands = landsAt(blow);
      expect(2 * APART - red.at(lands).ahead - blue.at(lands).ahead).toBeCloseTo(MOVES[blow.move].reach);
    }
    const last = blows.at(-1)!;
    const fall = FALLS[FINISHERS[last.move as keyof typeof FINISHERS].fall];
    const down = [2, 6].map((later) => blue.at(landsAt(last) + later).ahead - blue.at(landsAt(last)).ahead);
    expect(down).toEqual([expect.closeTo(-fall.back), expect.closeTo(-fall.back)]);
    expect(red.at(landsAt(last) + 6).ahead).toBe(0);
  });
});
