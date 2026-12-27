import { beforeEach, expect, it } from "vitest";
import { OfficeStore } from "../link/officeStore.ts";
import { TestOffice, agent, dice, listOf } from "../simulation/testing/office.ts";
import { Promoter } from "./fight.ts";

const AGENTS = [agent("a", { name: "Ada" }), agent("b", { name: "Bob" }), agent("c")];

let office: TestOffice;
let promoter: Promoter;
const until = (isThere: () => boolean) => {
  for (let step = 0; step < 900 && !isThere(); step++) {
    office.run(0.05);
    promoter.update();
  }
  expect(isThere()).toBe(true);
};

beforeEach(() => {
  const store = new OfficeStore();
  store.agents.value = listOf(...AGENTS);
  office = new TestOffice({ agents: AGENTS, random: dice(5) });
  promoter = new Promoter(store, office.simulation);
});

it("says who stands for what, who won, and leaves the result until you close it", () => {
  expect(promoter.start("a", "b", "Tabs or spaces?")).toBe(true);
  until(() => promoter.bout.value?.phase === "facing off");
  expect(promoter.bout.value).toMatchObject({ question: "Tabs or spaces?", boxers: [{ name: "Ada", says: "Tabs", health: 100 }, { name: "Bob", says: "Spaces" }], winner: null });
  expect(promoter.speeches.value.map(({ agentId, words }) => [agentId, words])).toEqual([["a", "Tabs!"], ["b", "Spaces!"]]);
  promoter.close();
  expect(promoter.bout.value).not.toBeNull();

  until(() => promoter.bout.value?.isOn === false);
  const { winner, boxers } = promoter.bout.value!;
  expect(boxers[winner === 0 ? 1 : 0].health).toBe(0);
  expect(promoter.speeches.value).toEqual([]);

  promoter.rematch();
  until(() => promoter.bout.value?.isOn === true);
  expect(promoter.bout.value).toMatchObject({ question: "Tabs or spaces?", winner: null });
});

it("forgets a fight that somebody walked out of", () => {
  promoter.start("a", "b", "");
  until(() => promoter.bout.value?.phase === "fighting");
  expect(promoter.bout.value!.boxers[0].says).toBeNull();
  office.simulation.sync(listOf(AGENTS[1]!, AGENTS[2]!), { atOnce: false });
  until(() => promoter.bout.value === null);
});
