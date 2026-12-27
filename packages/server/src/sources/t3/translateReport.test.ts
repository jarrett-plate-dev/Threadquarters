import { describe, expect, it } from "vitest";
import { toReport } from "./translateReport.ts";
import { threadHistorySchema, turnItemSchema } from "./wire.ts";

const NOW = "2026-12-24T12:30:00.000Z";
const at = (time: string) => `2026-12-24T${time}:00.000Z`;

const item = (type: string, change: object) => turnItemSchema.parse({ id: type, type, runId: "r4", status: "completed", updatedAt: at("12:10"), ...change });
const run = (ordinal: number, from: string, to: string | null) => ({
  id: `r${ordinal}`,
  ordinal,
  status: to ? "completed" : "running",
  startedAt: at(from),
  completedAt: to && at(to),
});
const EARLIER = [run(1, "09:00", "09:10"), run(2, "10:00", "10:12"), run(3, "11:00", "11:40")];
const history = (change: object = {}) => threadHistorySchema.parse({ runs: [...EARLIER, run(4, "12:00", null)], runtimeRequests: [], plans: [], ...change });
const report = (items: ReturnType<typeof item>[], change: object = {}, isBusy = true) => toReport("t3:1", history(change), items, isBusy, NOW);

describe("where a thread stands", () => {
  it("is about what you last asked for", () => {
    const { task, startedAt, endedAt, lastWords, earlier } = report([
      item("user_message", { runId: "r3", createdBy: "user", text: "Add a list" }),
      item("user_message", { createdBy: "user", text: "Now sort it" }),
      item("user_message", { createdBy: "agent", senderThreadId: "2", text: "Found something" }),
      item("assistant_message", { text: "Sorting by price first." }),
    ]);
    expect({ task, startedAt, endedAt, lastWords, earlier }).toEqual({
      task: "Now sort it",
      startedAt: at("12:00"),
      endedAt: null,
      lastWords: "Sorting by price first.",
      earlier: [10, 12, 40],
    });
  });

  it("knows what it is doing, and that it isn't done while something runs in the background", () => {
    const running = item("command_execution", { status: "running", input: "npm run dev" });
    expect(report([running]).now).toMatchObject({ kind: "command", label: "npm run dev" });
    const runs = [...EARLIER, run(4, "12:00", "12:20")];
    expect(report([], { runs }).endedAt).toBeNull();
    expect(report([], { runs }, false).endedAt).toBe(at("12:20"));
  });

  it("counts the steps of its to-do list", () => {
    const steps = [{ status: "completed" }, { status: "running" }, { status: "pending" }];
    const plan = { runId: "r4", kind: "todo_list", status: "active", steps };
    expect(report([], { plans: [plan] }).steps).toEqual({ done: 1, all: 3 });
    expect(report([], { plans: [{ ...plan, runId: "r2", status: "completed" }] }).steps).toBeNull();
    expect(report([], { plans: [{ runId: "r4", kind: "proposed_plan", status: "active" }] }).steps).toBeNull();
  });

  it("finds what slowed it down", () => {
    const { hiccups } = report(
      [
        item("command_execution", { runId: "r3", status: "failed", input: "an old one" }),
        item("command_execution", { input: "npm test", exitCode: 1 }),
        item("dynamic_tool", { status: "failed", toolName: "Read" }),
        item("command_execution", { input: "npm run build", outputIndicatesFailure: true }),
        item("command_execution", { input: "npm run lint", exitCode: 0 }),
        item("compaction", {}),
      ],
      {
        runtimeRequests: [
          { createdAt: at("11:10"), resolvedAt: at("11:20"), status: "resolved" },
          { createdAt: at("12:05"), resolvedAt: at("12:11"), status: "resolved" },
          { createdAt: at("12:28"), status: "pending" },
        ],
      },
    );
    expect(hiccups).toEqual([
      { kind: "failed", times: 3, last: "npm run build" },
      { kind: "waited", minutes: 8 },
      { kind: "condensed", times: 1 },
    ]);
  });

  it("has little to say about a thread that never started", () => {
    expect(toReport("t3:1", history({ runs: [] }), [], false, NOW)).toMatchObject({ startedAt: null, endedAt: null, earlier: [], hiccups: [] });
  });
});
