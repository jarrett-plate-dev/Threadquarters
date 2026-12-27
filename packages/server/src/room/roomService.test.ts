import { DatabaseSync } from "node:sqlite";
import { beforeEach, expect, it } from "vitest";
import type { Hole, Room } from "@office/core";
import { RoomService } from "./roomService.ts";
import { RoomStore } from "./roomStore.ts";

let database: DatabaseSync;
let service: RoomService;
let heard: Room[];
const hole = (along: number): Hole => ({ id: `left:${along}`, wall: "left", along, shape: "person" });

beforeEach(() => {
  database = new DatabaseSync(":memory:");
  service = new RoomService(new RoomStore(database));
  heard = [];
  service.changed.subscribe((room) => heard.push(room));
});

it("remembers where you put things", () => {
  service.moveFurniture("couch", { x: 1, z: 2, facing: 0 });
  service.moveFurniture("couch", { x: 3, z: 2, facing: 1 });
  expect(heard.at(-1)).toEqual({ moved: { couch: { x: 3, z: 2, facing: 1 } }, holes: [] });
  expect(new RoomService(new RoomStore(database)).now()).toEqual(heard.at(-1));
  service.putFurnitureBack();
  expect(service.now().moved).toEqual({});
});

it("keeps holes until somebody repairs them", () => {
  service.breakWall(hole(1));
  service.breakWall(hole(3));
  service.breakWall(hole(3));
  service.repairWall("left:1");
  expect(heard.at(-1)!.holes).toEqual([hole(3)]);
  service.repairWall(null);
  expect(heard.at(-1)!.holes).toEqual([]);
});

it("lets a small hole become a big one", () => {
  service.breakWall({ ...hole(1), shape: "kick" });
  service.breakWall(hole(1));
  expect(service.now().holes).toEqual([hole(1)]);
});

it("gives every team a half of its own, the one it wishes for if nobody has it, and lets a third one share", () => {
  const present = ["mac", "pc", "attic"];
  expect([service.halfFor("mac", "right", present), service.halfFor("pc", "right", present), service.halfFor("attic", "right", present)]).toEqual(["right", "left", "left"]);
  expect(service.halfFor("mac", "left", present)).toBe("right");
  const nextDay = new RoomService(new RoomStore(database));
  expect(present.map((team) => nextDay.halfFor(team, null, present))).toEqual(["right", "left", "left"]);
});

it("doesn't keep a half free for a team that isn't here", () => {
  for (const team of ["pc", "mac"]) service.halfFor(team, null, ["pc", "mac"]);
  expect(service.halfFor("attic", "right", ["pc"])).toBe("right");
  // Back again. It was here first, so the other one moves over at the next opening.
  const present = ["pc", "mac", "attic"];
  expect(present.map((team) => service.halfFor(team, null, present))).toEqual(["left", "right", "left"]);
});

it("repairs the oldest hole when there are too many", () => {
  for (let along = 0; along < 40; along++) service.breakWall(hole(along));
  expect(heard.at(-1)!.holes.map(({ along }) => along)).toEqual(Array.from({ length: 30 }, (_, index) => index + 10));
});
