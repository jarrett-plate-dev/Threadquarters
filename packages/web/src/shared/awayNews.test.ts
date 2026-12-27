import { layOutBoard, type Agent, type AgentState, type Recommendation } from "@office/core";
import { expect, it } from "vitest";
import { isNothingNew, whileYouWereAway } from "./awayNews.ts";

const at = (time: string) => `2026-12-24T${time}:00.000Z`;
const AWAY = { from: at("10:00"), until: at("12:00") };

const agent = (name: string, state: AgentState, since: string, change: Partial<Agent> = {}): Agent => ({
  id: name, source: "t3", name, leadId: null, projectId: null, project: null, model: null, state, since: at(since), createdAt: at("09:00"),
  signedOffAt: null, hidden: false, reachable: true, url: null, ...change,
});
const newsOf = (agents: Agent[], recommendations: Partial<Recommendation>[] = []) =>
  whileYouWereAway(AWAY, layOutBoard(agents, [], [], new Date(at("12:30"))), new Map(agents.map((one) => [one.id, one])), recommendations as Recommendation[]);

it("sorts everybody by what came of their work", () => {
  const { waiting, failed, finished, started, recommendations } = newsOf(
    [
      agent("asks", "waiting", "11:00"),
      agent("stuck", "failed", "11:10"),
      agent("ready", "finished", "11:20"),
      agent("signed off", "finished", "10:20", { signedOffAt: at("11:30") }),
      agent("new", "working", "11:40", { createdAt: at("11:40") }),
      agent("at it since breakfast", "working", "09:30"),
      agent("at it again", "working", "11:00"),
      agent("a helper", "finished", "11:00", { leadId: "new" }),
    ],
    [{ at: at("11:20") }, { at: at("09:20") }],
  );
  const names = Object.fromEntries(Object.entries({ waiting, failed, finished, started }).map(([group, cards]) => [group, cards.map(({ title }) => title)]));
  expect(names).toEqual({ waiting: ["asks"], failed: ["stuck"], finished: ["signed off", "ready"], started: ["new"] });
  expect(recommendations).toBe(1);
});

it("leaves out what was there before you left and what happened after you came back", () => {
  expect(isNothingNew(newsOf([agent("old question", "waiting", "09:50"), agent("just done", "finished", "12:10")]))).toBe(true);
});
