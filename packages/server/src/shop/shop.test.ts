import { DatabaseSync } from "node:sqlite";
import { GOODS, goodOf, type Pay } from "@office/core";
import { beforeEach, describe, expect, it } from "vitest";
import { anAgent } from "../testing/fakes.ts";
import { wagesFor, type Wage } from "./payroll.ts";
import { ShopService } from "./shopService.ts";
import { ShopStore } from "./shopStore.ts";
import { WageBook } from "./wageBook.ts";

let database: DatabaseSync;
let shop: ShopService;
const open = (gift = 400) => new ShopService(new ShopStore(database, gift));

beforeEach(() => {
  database = new DatabaseSync(":memory:");
  shop = open();
});

describe("the shop", () => {
  it("sells something once, for coins that are there", () => {
    shop.buy("cat");
    expect(shop.state()).toMatchObject({ coins: 150, owned: ["cat"] });
    expect(() => shop.buy("cat")).toThrow("You have the cat already.");
    expect(() => shop.buy("dog")).toThrow("That is 150 coins short.");
    expect(shop.state().coins).toBe(150);
  });

  it("wants the break room before the garden", () => {
    shop.pay({ coins: 5000, agentId: null });
    expect(() => shop.buy("garden")).toThrow("First you need the break room.");
    shop.buy("break-room");
    shop.buy("garden");
    expect(shop.state().owned).toEqual(["break-room", "garden"]);
  });

  it("puts a new look up right away, and you can change it back", () => {
    shop.buy("brick");
    expect(shop.state().look.walls).toBe("brick");
    shop.use("walls", null);
    expect(shop.state().look.walls).toBeNull();
    expect(() => shop.use("walls", "space")).toThrow("You don't have that.");
    expect(() => shop.use("floor", "brick")).toThrow("You don't have that.");
  });

  it("remembers everything, and gives its gift only once", () => {
    const heard: Pay[] = [];
    shop.paid.subscribe((pay) => heard.push(pay));
    shop.pay({ coins: 25, agentId: "t:1" });
    shop.buy("duck");
    expect(heard).toEqual([{ coins: 25, agentId: "t:1" }]);
    expect(open().state()).toEqual({ coins: 305, earned: 25, owned: ["duck"], look: { floor: null, walls: null, carpets: null, desks: null } });
  });

  it("only needs things that are for sale", () => {
    for (const { needs } of GOODS.map(({ id }) => goodOf(id))) if (needs) expect(goodOf(needs)).toBeDefined();
    expect(new Set(GOODS.map(({ id }) => id)).size).toBe(GOODS.length);
  });
});

describe("wages", () => {
  const at = (minute: number) => new Date(Date.parse("2026-12-24T10:00:00.000Z") + minute * 60_000).toISOString();
  const lead = anAgent({ since: at(0) });
  const done = { ...lead, state: "finished" as const, since: at(12) };

  const coins = (wages: Wage[]) => wages.reduce((sum, wage) => sum + wage.coins, 0);

  it("pay a turn by how long it took, up to a point", () => {
    expect(coins(wagesFor(lead, done))).toBe(22);
    expect(coins(wagesFor(lead, { ...done, since: at(600) }))).toBe(60);
  });
  it("pay most for your approval, but not for work that was put away by itself", () => {
    const approved = { ...done, signedOffAt: at(20) };
    expect(coins(wagesFor(done, approved))).toBe(40);
    expect(wagesFor(approved, { ...approved, name: "New name" })).toEqual([]);
    expect(wagesFor(done, { ...done, signedOffAt: done.since })).toEqual([]);
  });
  it("are in the book, so the same work is never paid twice", () => {
    const book = () => new WageBook(database);
    expect([book().enter("t:1", "work", at(12)), book().enter("t:1", "approval", at(12))]).toEqual([true, true]);
    expect([book().enter("t:1", "work", at(12)), book().enter("t:1", "approval", at(5))]).toEqual([false, false]);
    expect([book().enter("t:1", "work", at(30)), book().enter("t:2", "work", at(12))]).toEqual([true, true]);
  });
  it("pay helpers a little, and nobody for stopping, failing or being old", () => {
    const helper = { ...lead, leadId: "t:0" };
    expect(coins(wagesFor(helper, { ...helper, state: "idle" }))).toBe(5);
    expect(wagesFor(helper, { ...helper, state: "failed" })).toEqual([]);
    expect(wagesFor(lead, { ...lead, state: "idle" })).toEqual([]);
    expect(wagesFor(undefined, done)).toEqual([]);
    expect(wagesFor(lead, { ...lead, state: "waiting" })).toEqual([]);
  });
});
