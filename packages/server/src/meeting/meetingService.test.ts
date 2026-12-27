import { DatabaseSync } from "node:sqlite";
import { beforeEach, describe, expect, it } from "vitest";
import { Roster } from "../agents/roster.ts";
import { Switchboard } from "../agents/switchboard.ts";
import { OfficeLog } from "../log/officeLog.ts";
import { FakeCommands, FakeSource, aReport, anAgent } from "../testing/fakes.ts";
import { MeetingService } from "./meetingService.ts";
import { statusQuestion } from "./question.ts";

let source: FakeSource;
let commands: FakeCommands;
let meeting: MeetingService;

beforeEach(() => {
  source = new FakeSource();
  commands = new FakeCommands();
  const roster = new Roster(new OfficeLog(new DatabaseSync(":memory:")));
  const switchboard = new Switchboard(roster);
  meeting = new MeetingService(roster, switchboard);
  switchboard.open({ source, commands }, "left");
  source.tell.replaced(["t:1", "t:2", "t:3", "t:4"].map((id) => anAgent({ id })));
});

const settled = () => new Promise((resolve) => setTimeout(resolve));
const answers = () => Object.fromEntries(meeting.asides().map(({ agentId, text, problem }) => [agentId, text ?? problem]));

describe("asking in a meeting", () => {
  it("shows who is thinking, and then the answer", async () => {
    const asked = meeting.ask("t:1");
    await settled();
    expect(answers()).toEqual({ "t:1": null });
    commands.asides.get("t:1")!.resolve("Nearly there.");
    await asked;
    expect(answers()).toEqual({ "t:1": "Nearly there." });
  });

  it("asks nobody twice at once, and only a few at a time", async () => {
    const asked = Promise.all(["t:1", "t:1", "t:2", "t:3", "t:4"].map((id) => meeting.ask(id)));
    await settled();
    expect(commands.done).toEqual(["ask aside t:1", "ask aside t:2", "ask aside t:3"]);
    commands.asides.get("t:2")!.resolve("Done.");
    await settled();
    expect(commands.done.at(-1)).toBe("ask aside t:4");
    for (const id of ["t:1", "t:3", "t:4"]) commands.asides.get(id)!.resolve("Done.");
    await asked;
  });

  it("says so when somebody can't answer", async () => {
    const asked = meeting.ask("t:1");
    await settled();
    commands.asides.get("t:1")!.reject(new Error("It took too long to answer."));
    await expect(asked).rejects.toThrow("too long");
    expect(answers()).toEqual({ "t:1": "It took too long to answer." });
  });

  it("forgets the answer of somebody who left", async () => {
    const asked = meeting.ask("t:1");
    await settled();
    commands.asides.get("t:1")!.resolve("Nearly there.");
    await asked;
    source.tell.removed("t:1");
    expect(meeting.asides()).toEqual([]);
  });
});

it("tells an agent what the office saw, because it may not know its last minutes yet", () => {
  const question = statusQuestion(
    aReport({
      steps: { done: 2, all: 5 },
      now: { kind: "command", label: "npm test", at: "2026-12-24T10:20:00.000Z" },
      hiccups: [{ kind: "failed", times: 3, last: "npm run build" }],
    }),
    "2026-12-24T10:25:00.000Z",
  );
  expect(question).toContain("Don't use any tools");
  expect(question).toContain('- You were asked: "Fix the form"');
  expect(question).toContain("- You have been at it for 25 min and you still are.");
  expect(question).toContain("- 2 of the 5 steps on your list are done.");
  expect(question).toContain('- Right now: command "npm test".');
  expect(question).toContain('- 3 of the things you ran failed, most recently "npm run build".');
});
