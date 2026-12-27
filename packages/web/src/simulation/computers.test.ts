import { describe, expect, it } from "vitest";
import { ROOM, WINDOWS } from "./floorPlan.ts";
import { TestOffice, agent } from "./testing/office.ts";

const NORTH = Math.PI;
const EAST = Math.PI / 2;

describe("somebody's computer", () => {
  const withHands = () => {
    const office = new TestOffice({ agents: [agent("a")] });
    office.standAt(0, 1.6, -0.3, EAST);
    office.simulation.grabComputer();
    office.run(0.2);
    return office;
  };

  it("comes along in your arms while its owner protests, and you can't do much else", () => {
    const { simulation } = withHands();
    expect([simulation.you.pose, simulation.hasComputer(0), simulation.looseComputers.length]).toEqual(["hold", false, 1]);
    expect(simulation.people.get("a")!.isProtesting).toBe(true);
    expect([simulation.pieceWithinReach(), simulation.targetWithinReach(), simulation.withinReach()]).toEqual([null, false, null]);
  });

  it("goes back when you think better of it", () => {
    const { simulation, ...office } = withHands();
    simulation.putComputerBack();
    for (let step = 0; step < 20; step++) simulation.update(0.05, { x: 0, z: 0 });
    expect([simulation.hasComputer(0), simulation.you.pose, office.happened.length]).toEqual([true, "stand", 1]);
  });

  it("falls to bits on the floor or against a wall, and a new one comes down", () => {
    const office = withHands();
    office.simulation.you.standAt({ x: ROOM.maxX - 4, z: 4, facing: EAST });
    office.simulation.throwComputer();
    office.run(0.3);
    expect(office.simulation.you.pose).toBe("heave");
    office.run(1.5);
    expect([office.simulation.looseComputers, office.simulation.hasComputer(0)]).toEqual([[], false]);
    office.run(4);
    expect(office.simulation.hasComputer(0)).toBe(true);
    expect(office.story).toEqual(["lifted", "swing", "smash", "delivery"]);
  });

  it("goes out of the window, glass and all the first time, and lands on a car", () => {
    const office = withHands();
    const throwOut = () => {
      office.simulation.you.standAt({ x: WINDOWS[1]!.x, z: -2, facing: NORTH });
      office.simulation.throwComputer();
      office.run(6);
    };
    throwOut();
    expect(office.simulation.breaches).toMatchObject([{ hole: { shape: "window" } }]);
    office.standAt(0, 1.6, -0.3, EAST);
    office.simulation.grabComputer();
    throwOut();
    expect(office.story).toEqual(["lifted", "swing", "glass-breaks", "car-alarm", "delivery", "lifted", "swing", "car-alarm", "delivery"]);
  });

  it("is no good for whoever is in the way", () => {
    const office = withHands();
    const { position } = office.simulation.people.get("a")!;
    office.simulation.you.standAt({ x: position.x + 7.4, z: position.z, facing: -EAST });
    office.simulation.throwComputer();
    office.run(1.5);
    expect(office.simulation.people.get("a")!.meltdown).not.toBeNull();
    expect(office.story).toContain("smash");
  });
});
