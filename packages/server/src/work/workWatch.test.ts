import type { AgentTalk, WorkKind, WorkList } from "@office/core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Roster } from "../agents/roster.ts";
import { OfficeLog } from "../log/officeLog.ts";
import { openDatabase } from "../storage/database.ts";
import { anAgent, FakeSource } from "../testing/fakes.ts";
import { kindOf, WorkWatch } from "./workWatch.ts";

const START = Date.parse("2026-12-27T10:00:00.000Z");
const at = (seconds: number) => new Date(START + seconds * 1000).toISOString();
const doing = (...work: WorkKind[]): Pick<AgentTalk, "steps" | "now"> => ({ steps: work.map((kind) => ({ work: kind, at: at(0) })), now: null });
const kindAfter = (talk: Pick<AgentTalk, "steps" | "now">, seconds = 0) => kindOf(talk, at(0), START + seconds * 1000);

describe("what somebody is busy with", () => {
  it("is what most of the last steps were, and of two the latest", () => {
    expect(kindAfter(doing("research", "research", "build"))).toBe("research");
    expect(kindAfter(doing("research", "build", "research", "build"))).toBe("build");
    expect(kindAfter(doing("research", "research", "research", "research", "test", "test", "test", "test"))).toBe("test");
  });
  it("is nothing before the first step, and while they wait for a helper", () => {
    expect(kindAfter(doing())).toBeNull();
    const helperSince = (seconds: number) => ({ ...doing("build"), now: { kind: "helper" as const, label: "Read the tests", at: at(seconds) } });
    expect(kindAfter(helperSince(5))).toBeNull();
    // They went on by themselves meanwhile.
    expect(kindAfter(helperSince(-5))).toBe("build");
  });
  it("has nothing to do with what they did for the last question", () => {
    expect(kindOf(doing("test", "test"), at(1), START)).toBeNull();
  });
  it("is over after a while of only thinking, but not while something runs", () => {
    expect(kindAfter({ ...doing("test"), now: { kind: "thinking", label: "", at: at(1) } }, 600)).toBeNull();
    expect(kindAfter({ ...doing("test"), now: { kind: "command", label: "npm test", at: at(1) } }, 600)).toBe("test");
  });
});

describe("the watch", () => {
  let source: FakeSource;
  let watch: WorkWatch;
  let close: () => void;
  const news: WorkList[] = [];
  const act = (id: string, ...work: WorkKind[]) => source.speak({ agentId: id, utterances: [], ...doing(...work) });

  beforeEach(() => {
    vi.useFakeTimers({ now: START });
    news.length = 0;
    source = new FakeSource();
    const roster = new Roster(new OfficeLog(openDatabase(":memory:")));
    roster.follow(source, "left");
    watch = new WorkWatch(roster);
    watch.start();
    close = watch.watch((list) => news.push(list));
    source.tell.replaced([anAgent({ id: "a" }), anAgent({ id: "b", leadId: "a" }), anAgent({ id: "c", state: "finished" })]);
  });
  afterEach(() => {
    watch.stop();
    vi.useRealTimers();
  });

  it("follows whoever is working, helpers too, and lets go when they stop", () => {
    expect(source.followed).toEqual(["a", "b"]);
    act("a", "build");
    act("b", "research");
    expect(watch.list()).toEqual({ a: "build", b: "research" });
    source.tell.changed(anAgent({ id: "a", state: "finished" }));
    expect(source.followed).toEqual(["b"]);
    expect(news.at(-1)).toEqual({ b: "research" });
  });

  it("reads along only while somebody looks, and a little longer", () => {
    close();
    vi.advanceTimersByTime(60_000);
    expect(source.followed).toEqual(["a", "b"]);
    vi.advanceTimersByTime(5 * 60_000);
    expect(source.followed).toEqual([]);
    source.tell.changed(anAgent({ id: "c" }));
    expect(source.followed).toEqual([]);
    watch.watch(() => {});
    expect(source.followed.toSorted()).toEqual(["a", "b", "c"]);
  });

  it("lets them stay somewhere for a moment before they move on, also when they have gone quiet", () => {
    act("a", "research");
    vi.advanceTimersByTime(10_000);
    act("a", "research", "test", "test");
    expect(watch.list()).toEqual({ a: "research" });
    vi.advanceTimersByTime(45_000);
    expect(watch.list()).toEqual({ a: "test" });
    // A helper goes out: that alone doesn't send them back at once either.
    source.speak({ agentId: "a", utterances: [], ...doing("test"), now: { kind: "helper", label: "", at: at(56) } });
    expect(watch.list()).toEqual({ a: "test" });
    vi.advanceTimersByTime(45_000);
    expect(watch.list()).toEqual({});
    expect(news).toHaveLength(3);
  });
});
