import { expect, test } from "vitest";
import type { Agent } from "@office/core";
import { PIECES } from "../../simulation/pieces.ts";
import { Person } from "../../simulation/person.ts";
import type { Pose } from "../../simulation/pose.ts";
import { AT_PIECE, mutteredBy } from "./mutterings.ts";

const agent = (id: string): Agent => ({
  id, source: "t3", name: id, leadId: null, projectId: "shop", project: null, model: null, state: "finished",
  since: "2026-12-27T10:00:00Z", createdAt: "2026-12-27T10:00:00Z", signedOffAt: null, hidden: false, reachable: true, url: null,
});

function somebodyAt(piece: string, pose: Pose, id = "a"): Person {
  const spot = { x: 0, z: 0, facing: 0 };
  const person = new Person(agent(id), { spot, seated: true, desk: null }, spot, { findPath: () => [], random: () => 0.5 });
  person.pastime = { place: { spot, seated: false, desk: null, poses: [pose] }, piece, left: 60, over: () => {} };
  return person;
}
const minuteOf = (person: Person) => Array.from({ length: 600 }, (_, tenth) => mutteredBy(person, tenth / 10));

test("everything there is something to say about exists", () => {
  for (const piece of Object.keys(AT_PIECE)) expect(PIECES).toHaveProperty(piece);
});

test("somebody at the drawers says something now and then, and mostly nothing", () => {
  const said = minuteOf(somebodyAt("tool-chest", "file"));
  const words = said.filter((line) => line !== null);
  expect(words.length).toBeGreaterThan(30);
  expect(words.length).toBeLessThan(said.length / 3);
  for (const line of words) expect(AT_PIECE["tool-chest"]).toContain(line);
});

test("nobody mumbles at their own desk, or while they listen to you", () => {
  const atDesk = somebodyAt("tool-chest", "file");
  atDesk.pastime = null;
  expect(minuteOf(atDesk).every((line) => line === null)).toBe(true);
  const listening = somebodyAt("tool-chest", "file");
  listening.isListening = true;
  expect(minuteOf(listening).every((line) => line === null)).toBe(true);
});
