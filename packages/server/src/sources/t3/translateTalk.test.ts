import { describe, expect, it } from "vitest";
import { toTalk } from "./translateTalk.ts";
import { turnItemSchema } from "./wire.ts";

/** Whatever is on drive C is here. */
const pictures = { attachment: (id: string) => `/pictures/t3/${id}`, file: (path: string) => (path.startsWith("C:") ? "/pictures/t3/file" : null) };
const item = (type: string, change: object) => turnItemSchema.parse({ id: `${type}-1`, type, status: "completed", updatedAt: "2026-12-24T10:00:00.000Z", ...change });
const lines = (agentId: string, leadId: string | null, ...items: ReturnType<typeof item>[]) =>
  toTalk(agentId, leadId, { items, completedTurns: new Set() }, pictures).utterances.map(({ from, to, text }) => `${from} > ${to}: ${text}`);
const talkOf = (...items: ReturnType<typeof item>[]) => toTalk("t3:1", null, { items, completedTurns: new Set(["done"]) }, pictures);

it("knows who says something to a lead", () => {
  expect(
    lines(
      "t3:1",
      null,
      item("user_message", { text: "Fix it", createdBy: "user" }),
      item("user_message", { text: "Tests are done", createdBy: "system" }),
      item("user_message", { text: "I found it", createdBy: "agent", senderThreadId: "2" }),
      item("assistant_message", { text: "On it" }),
    ),
  ).toEqual(["you > t3:1: Fix it", "office > t3:1: Tests are done", "t3:2 > t3:1: I found it", "t3:1 > you: On it"]);
});

it("hears a lead and its helper from both sides", () => {
  expect(lines("t3:1", null, item("subagent", { childThreadId: "2", prompt: "Which tests?", result: "None" }))).toEqual(["t3:1 > t3:2: Which tests?", "t3:2 > t3:1: None"]);
  expect(lines("t3:2", "t3:1", item("user_message", { text: "Which tests?", createdBy: "agent" }), item("assistant_message", { text: "None" }))).toEqual([
    "t3:1 > t3:2: Which tests?",
    "t3:2 > t3:1: None",
  ]);
});

it("holds on to what you and they said, however much they did since", () => {
  const minute = (count: number) => new Date(Date.parse("2026-12-24T10:00:00.000Z") + count * 60_000).toISOString();
  const answered = [1, 2].flatMap((turn) => [
    item("user_message", { id: `q${turn}`, text: `question ${turn}`, createdBy: "user", startedAt: minute(turn * 2) }),
    item("assistant_message", { id: `a${turn}`, text: `answer ${turn}`, runId: `turn ${turn}`, startedAt: minute(turn * 2 + 1) }),
  ]);
  const since = Array.from({ length: 150 }, (_, index) => [
    item("assistant_message", { id: `u${index}`, text: `update ${index}`, runId: "now", startedAt: minute(10 + index) }),
    item("subagent", { id: `h${index}`, childThreadId: `${index}`, prompt: "Read this", result: "Done", startedAt: minute(10 + index) }),
  ]).flat();
  const yours = talkOf(...answered, item("user_message", { id: "q3", text: "question 3", createdBy: "user", startedAt: minute(9) }), ...since).utterances.filter(({ from, to }) => [from, to].includes("you"));
  expect(yours.slice(0, 6).map(({ text }) => text)).toEqual(["question 1", "answer 1", "question 2", "answer 2", "question 3", "update 109"]);
  expect(yours.at(-1)!.text).toBe("update 149");
});

it("shows a question with its choices", () => {
  const question = item("user_input_request", { questions: [{ id: "q", question: "Which one?", options: [{ label: "Index" }, { label: "Cache" }] }] });
  expect(lines("t3:1", null, question)).toEqual(["t3:1 > you: Which one?\n- Index\n- Cache"]);
});

it("shows what was sent along with a text that is far too long", () => {
  const long = item("user_message", { createdBy: "user", text: "a".repeat(20_000), attachments: [{ type: "image", id: "a1", name: "bug.png" }] });
  expect(talkOf(long).utterances[0]!.text).toMatch(/^a+…\n\n!\[bug\.png\]\(\/pictures\/t3\/a1\)$/);
});

it("shows pictures: sent along, or named by their path", () => {
  const sent = item("user_message", { createdBy: "user", text: "", attachments: [{ type: "image", id: "a1", name: "bug.png" }, { type: "file", id: "a2", name: "notes.txt" }] });
  const shown = item("assistant_message", { text: "Look:\n\n![](C:\\shots\\new.png)\n![Theirs](/Users/you/x.png)" });
  expect(lines("t3:1", null, sent, shown)).toEqual([
    "you > t3:1: ![bug.png](/pictures/t3/a1)",
    "t3:1 > you: Look:\n\n![new.png](/pictures/t3/file)\n![Theirs](/Users/you/x.png)",
  ]);
});

it("knows what somebody is doing only while they are doing it", () => {
  expect(talkOf(item("command_execution", { status: "running", input: "npm  test" })).now).toMatchObject({ kind: "command", label: "npm test" });
  expect(talkOf(item("command_execution", { input: "npm test" })).now).toBeNull();
});

describe("what was said along the way", () => {
  const says = (id: string, text: string, change = {}) => item("assistant_message", { id, text, runId: "done", ...change });
  const asks = (id: string) => item("user_message", { id, text: id, createdBy: "user", runId: "done" });
  const folded = (...items: ReturnType<typeof item>[]) => talkOf(...items).utterances.filter(({ isOnTheWay }) => isOnTheWay).map(({ id }) => id);

  it("folds away once the answer is there", () => {
    expect(folded(asks("q"), says("1", "Looking"), says("2", "Found it"), says("3", "Fixed"))).toEqual(["1", "2"]);
    expect(folded(says("1", "First turn"), says("2", "Second turn", { runId: "later" }))).toEqual([]);
  });
  it("stays while they are at it, or when the turn went wrong", () => {
    const now = { runId: "now" };
    expect(folded(says("1", "Looking", now), says("2", "Found it", now))).toEqual([]);
  });
  it("leaves the last words before each message of yours, and pictures", () => {
    expect(folded(says("1", "Looking"), says("2", "Which one?"), asks("this one"), says("3", "Right"), says("4", "![New](C:\\new.png)"), says("5", "Fixed"))).toEqual(["1", "3"]);
  });
  it("folds what a tool reports back, always", () => {
    expect(folded(item("notification", { id: "n", summary: "A command is done" }), says("1", "Good"))).toEqual(["n"]);
  });
});

it("remembers what kind of work the last steps were", () => {
  const steps = [
    item("dynamic_tool", { id: "a", toolName: "Read", input: { file_path: "form.ts" } }),
    item("dynamic_tool", { id: "b", toolName: "PowerShell", input: { command: "npm test" } }),
    item("reasoning", { id: "c", text: "Hm" }),
    item("file_change", { id: "d", fileName: "form.ts" }),
    item("dynamic_tool", { id: "e", toolName: "mcp__browser__take_screenshot", input: {} }),
    item("dynamic_tool", { id: "f", toolName: "mcp__t3-code__t3_project_list", input: {} }),
  ];
  expect(talkOf(...steps).steps.map(({ work }) => work)).toEqual(["research", "test", "build", "test"]);
});
