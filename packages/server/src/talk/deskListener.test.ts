import type { AgentTalk, Conversation, Utterance, Voice } from "@office/core";
import { expect, it } from "vitest";
import { weave } from "./deskListener.ts";

let count = 0;
const said = (at: string, from: Voice, to: Voice, text: string): Utterance => ({ id: `${++count}`, at, from, to, text, streaming: false, isOnTheWay: false });
const talkOf = (agentId: string, ...utterances: Utterance[]): AgentTalk => ({ agentId, utterances, now: null, steps: [] });
const agents = new Map([["lead", { name: "Fix the form", leadId: null }], ["helper", { name: "Read the tests", leadId: "lead" }], ["other", { name: "Plan the week", leadId: null }]]);
const lines = ({ utterances }: Conversation) => utterances.map(({ from, text }) => `${from}: ${text}`);
const nobody = () => undefined;

it("keeps what the lead and its helpers say to each other out of your conversation", () => {
  const talk = weave(
    "lead",
    [
      talkOf("lead", said("1", "you", "lead", "Fix it"), said("2", "lead", "helper", "Which tests?"), said("5", "helper", "lead", "None"), said("6", "lead", "you", "Fixed")),
      talkOf("helper", said("3", "lead", "helper", "Which tests?"), said("4", "helper", "lead", "None")),
    ],
    (id) => agents.get(id),
  );
  expect(lines(talk)).toEqual(["you: Fix it", "lead: Fixed"]);
  // Both ends have the order and the answer. You see them once.
  expect(talk.helpers.map(({ name, ...helper }) => [name, ...lines(helper)])).toEqual([["Read the tests", "lead: Which tests?", "helper: None"]]);
});

it("shows an order with a picture once, though each end has its own address for it", () => {
  const order = (at: string, id: string) => said(at, "lead", "helper", `Like this: ![Page](/pictures/t3/${id})`);
  expect(weave("lead", [talkOf("lead", order("1", "a")), talkOf("helper", order("2", "b"))], nobody).helpers[0]!.utterances).toHaveLength(1);
});

it("keeps everything you say, also when you repeat yourself", () => {
  const { utterances } = weave("lead", [talkOf("lead", said("1", "you", "lead", "continue"), said("2", "you", "lead", "continue"))], nobody);
  expect(utterances).toHaveLength(2);
});

it("shows an order from another lead, because without it the answer makes no sense", () => {
  const talk = weave("lead", [talkOf("lead", said("1", "other", "lead", "Look at the form"), said("2", "lead", "you", "Done"))], (id) => agents.get(id));
  expect(lines(talk)).toEqual(["other: Look at the form", "lead: Done"]);
  expect(talk.helpers).toEqual([]);
});
