import { DatabaseSync } from "node:sqlite";
import { beforeEach, describe, expect, it } from "vitest";
import { OfficeLog } from "../log/officeLog.ts";
import { FakeSource, anAgent } from "../testing/fakes.ts";
import { Roster } from "./roster.ts";

let database: DatabaseSync;
let source: FakeSource;
let roster: Roster;

function openRoster(): void {
  source = new FakeSource();
  roster = new Roster(new OfficeLog(database));
  roster.follow(source, "left");
}
const lines = () => new OfficeLog(database).page().entries.map(({ agentName, text }) => `${agentName}: ${text}`).reverse();

beforeEach(() => {
  database = new DatabaseSync(":memory:");
  openRoster();
});

describe("the roster as an audit log", () => {
  it("writes down every arrival and every change, and nothing twice", () => {
    source.tell.replaced([anAgent()]);
    source.tell.changed(anAgent());
    source.tell.changed(anAgent({ state: "finished" }));
    source.tell.changed(anAgent({ state: "finished", signedOffAt: "2026-12-24T12:00:00.000Z" }));
    expect(lines()).toEqual(["Fix the form: came in to work on Web shop", "Fix the form: finished its turn", "Fix the form: was signed off"]);
  });

  it("catches up on what happened while the office was closed", () => {
    source.tell.replaced([anAgent()]);
    openRoster();
    source.tell.replaced([anAgent({ state: "failed" })]);
    expect(lines()).toEqual(["Fix the form: came in to work on Web shop", "Fix the form: stopped on an error"]);
  });

  it("writes down who is gone, once", () => {
    source.tell.replaced([anAgent()]);
    source.tell.replaced([]);
    openRoster();
    source.tell.replaced([]);
    expect(lines().at(-1)).toBe("Fix the form: is no longer listed in Fake tool");
    expect(lines()).toHaveLength(2);
  });

  it("can't be changed or shortened, not even by us", () => {
    source.tell.replaced([anAgent()]);
    expect(() => database.exec("UPDATE log SET text = 'nothing happened'")).toThrow(/only be added to/);
    expect(() => database.exec("DELETE FROM log")).toThrow(/only be added to/);
  });
});

describe("who is in the room", () => {
  const ids = () => roster.inTheRoom().map(({ id }) => id);

  it("has leads until they are signed off, and helpers while they are busy", () => {
    const helper = anAgent({ id: "t:2", leadId: "t:1" });
    source.tell.replaced([helper, anAgent()]);
    expect(ids().sort()).toEqual(["t:1", "t:2"]);
    source.tell.changed({ ...helper, state: "idle" });
    expect(ids()).toEqual(["t:1"]);
    source.tell.changed(anAgent({ state: "finished", signedOffAt: "2026-12-24T12:00:00.000Z" }));
    expect(ids()).toEqual([]);
  });

  it("sends the helpers out with their lead", () => {
    source.tell.replaced([anAgent(), anAgent({ id: "t:2", leadId: "t:1" })]);
    const left: string[] = [];
    roster.left.subscribe((id) => left.push(id));
    source.tell.changed(anAgent({ hidden: true }));
    expect(left.sort()).toEqual(["t:1", "t:2"]);
  });
});
