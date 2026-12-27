import { describe, expect, it } from "vitest";
import { TestOffice, agent, dice } from "./testing/office.ts";

const burningDesks = ({ simulation }: TestOffice) => [...simulation.flames.keys()].sort((a, b) => a - b);
/** Somebody at the first desk, and you beside it with a match. */
const onFire = () => {
  const office = new TestOffice({ agents: [agent("a"), agent("far", { source: "t" })], random: dice(3) });
  office.standAt(0, 1.6, -0.3, -Math.PI / 2);
  expect(office.simulation.deskWithinReach()).toBe("whole");
  office.simulation.lightDesk();
  return office;
};

describe("a desk on fire", () => {
  it("makes whoever sits there run around, and nobody else", () => {
    const office = onFire();
    office.run(1);
    const { people } = office.simulation;
    expect([people.get("a")!.pose, people.get("far")!.pose]).toEqual(["panic", "type"]);
    expect(burningDesks(office)).toEqual([0]);
  });

  it("is out after a few goes with the extinguisher, and work goes on", () => {
    const office = onFire();
    office.run(3);
    expect(office.simulation.deskWithinReach()).toBe("burning");
    office.simulation.putOutFire();
    office.run(1);
    expect([office.simulation.you.pose, burningDesks(office).length]).toEqual(["extinguish", 1]);
    office.run(20);
    expect(burningDesks(office)).toEqual([]);
    expect(office.simulation.people.get("a")!.pose).toBe("type");
    expect(office.story).toEqual(["ignite", "foam", "foam", "foam", "put-out"]);
  });

  it("spreads when you leave it alone, until the sprinklers come on and all is as before", () => {
    const office = onFire();
    office.run(8);
    expect(burningDesks(office).length).toBeGreaterThan(1);
    let seconds = 8;
    for (; !office.simulation.isRaining && seconds < 40; seconds++) office.run(1);
    expect(seconds).toBeLessThan(30);
    office.run(30);
    expect([office.simulation.isRaining, burningDesks(office), office.simulation.people.get("a")!.pose]).toEqual([false, [], "type"]);
  });
});
