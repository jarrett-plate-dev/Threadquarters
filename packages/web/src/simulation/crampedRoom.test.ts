import { GOOD_IDS } from "@office/core";
import { beforeEach, describe, expect, it } from "vitest";
import { CORRIDORS, walkableUpTo } from "./floorPlan.ts";
import { floorOf, obstaclesIn } from "./furniture.ts";
import { blockBetween, distance, distanceToBlock, type Block, type Point } from "./geometry.ts";
import { OfficeSimulation } from "./officeSimulation.ts";
import { PIECES } from "./pieces.ts";
import { WalkingGrid } from "./walkingGrid.ts";
import { You } from "./you.ts";

const STILL = { x: 0, z: 0 };
const repeatable = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

let office: OfficeSimulation;
const run = (seconds: number) => {
  for (let step = 0; step < seconds * 20; step++) office.update(0.05, STILL);
};
const goTo = (at: Point) => {
  office.you.position = { x: at.x, z: at.z };
  office.update(0, STILL);
};

beforeEach(() => {
  office = new OfficeSimulation(repeatable(7));
  office.stock({ owned: [], earned: 0 });
});

describe("a bit of floor that you can't get to", () => {
  /** Four walls around the middle, with nothing inside. */
  const pocket: Block[] = [
    { x: 0, z: -1.5, facing: 0, width: 3.2, depth: 0.2 },
    { x: 0, z: 1.5, facing: 0, width: 3.2, depth: 0.2 },
    { x: -1.5, z: 0, facing: 0, width: 0.2, depth: 3.2 },
    { x: 1.5, z: 0, facing: 0, width: 0.2, depth: 3.2 },
  ];
  const grid = new WalkingGrid({ minX: -5, maxX: 5, minZ: -5, maxZ: 5 }, pocket, { x: -4, z: -4 });

  it("is nobody's goal", () => {
    expect(grid.unreachable([{ x: 0, z: 0 }, { x: 3, z: 3 }])).toEqual([{ x: 0, z: 0 }]);
  });

  it("is never the last bit on the way to a chair beside it", () => {
    // In the wall, and closer to the inside.
    const chair = { x: 1.4, z: 0 };
    const beforeLast = grid.path({ x: -4, z: 0 }, chair).at(-2)!;
    expect(beforeLast.x).toBeGreaterThan(1.6);
  });
});

describe("between a cupboard and a wall", () => {
  it("you come out on the side of the room", () => {
    const you = new You(() => 0.5);
    const [wall, cupboard] = [blockBetween(-1, 0, -5, 5), blockBetween(0, 1, -1, 1)];
    you.position = { x: -0.1, z: 0 };
    you.update(0.05, STILL, { floor: { minX: 0, maxX: 5, minZ: -5, maxZ: 5 }, obstacles: [wall, cupboard] });
    expect(you.position.x).toBeGreaterThan(1);
  });
});

describe("furniture in the wrong place", () => {
  it("doesn't keep you from moving something else", () => {
    // In a corner, so there is no way to the chairs behind it.
    office.arrange({ moved: { "desk-1": { x: -16, z: -4, facing: Math.PI } }, holes: [] });
    const { leadSeat, helperSeats } = office.layout.desks[0]!;
    const grid = new WalkingGrid(walkableUpTo(office.layout.front), obstaclesIn(office.layout), CORRIDORS.left);
    expect(grid.unreachable([leadSeat, ...helperSeats])).not.toEqual([]);
    const bin = [...office.layout.spots].find(([id]) => PIECES[id]!.name === "bin")!;
    goTo(bin[1]);
    office.pickUp();
    goTo({ x: bin[1].x + 0.3, z: bin[1].z + 0.3 });
    expect(office.carrying).toMatchObject({ piece: bin[0], fits: true });
  });

  it("closes the place it stands on, until it is gone", () => {
    const { at } = office.layout.uses.find(({ piece }) => piece === "punching-bag")!;
    const [bin] = [...office.layout.spots.keys()].filter((id) => PIECES[id]!.name === "bin");
    goTo(at);
    expect(office.usableWithinReach()).toEqual({ name: "punching bag", how: "use" });
    office.arrange({ moved: { [bin!]: { x: at.x, z: at.z, facing: 0 } }, holes: [] });
    expect(office.usableWithinReach()).toBeNull();
    office.arrange({ moved: {}, holes: [] });
    expect(office.usableWithinReach()).not.toBeNull();
  });
});

describe("with a pet around", () => {
  it("you can still use what you stand at, but not carry off what you lie in", () => {
    office.stock({ owned: ["dog"], earned: 0 });
    const bed = office.layout.uses.find(({ piece }) => piece === "bed-1")!;
    goTo({ x: bed.at.x, z: bed.at.z + 0.4 });
    run(12);
    expect(distance(office.pets[0]!.position, office.you.position)).toBeLessThan(3);
    expect(office.usableWithinReach()).toMatchObject({ how: "use" });
    expect(office.pieceWithinReach()).toBe(PIECES["bed-1"]!.name);
    office.use();
    office.update(0.05, STILL);
    expect(office.pieceWithinReach()).toBeNull();
    office.pickUp();
    expect(office.carrying).toBeNull();
  });

  it.each(["robot-vacuum", "dog"] as const)("the %s gets out from under what you put on top of it", (id) => {
    office.stock({ owned: GOOD_IDS, earned: 0 });
    // Long enough for the dog to fall asleep.
    run(60);
    const pet = office.pets.find((one) => one.id === id)!;
    const table = { ...pet.position, facing: 0 };
    const awayFromTable = () => Math.min(...floorOf("meeting-table", table).map((block) => distanceToBlock(block, pet.position)));
    office.arrange({ moved: { "meeting-table": table }, holes: [] });
    expect(awayFromTable()).toBe(0);
    run(5);
    expect(awayFromTable()).toBeGreaterThan(0);
  });
});
