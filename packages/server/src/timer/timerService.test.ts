import { DatabaseSync } from "node:sqlite";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { minutesFocusedOn } from "@office/core";
import { OfficeLog } from "../log/officeLog.ts";
import { TimerService } from "./timerService.ts";
import { TimerStore } from "./timerStore.ts";

const MINUTE = 60_000;

let database: DatabaseSync;
let log: OfficeLog;
let service: TimerService;
const open = () => {
  service = new TimerService(new TimerStore(database), log);
  service.start();
};
const focusedToday = () => minutesFocusedOn(new Date(), service.state().spells);

beforeEach(() => {
  vi.useFakeTimers({ now: new Date("2026-05-04T10:00:00") });
  database = new DatabaseSync(":memory:");
  log = new OfficeLog(database);
  open();
});
afterEach(() => {
  service.stop();
  vi.useRealTimers();
});

describe("the focus timer", () => {
  it("rings when its time is up, says so in the log, and stays until you put it away", () => {
    const heard = vi.fn();
    service.changed.subscribe(heard);
    service.begin("focus", 25, "The checkout");
    vi.advanceTimersByTime(24 * MINUTE);
    expect(service.state().timer).toMatchObject({ about: "The checkout", isOver: false });
    vi.advanceTimersByTime(MINUTE);
    expect(heard).toHaveBeenLastCalledWith(expect.objectContaining({ timer: expect.objectContaining({ isOver: true }) }));
    expect(log.page().entries[0]).toMatchObject({ who: "office", text: "Focus time is over: The checkout" });
    expect(focusedToday()).toBe(25);
    service.putAway();
    expect([service.state().timer, focusedToday()]).toEqual([null, 25]);
  });

  it("counts what you did when you stop early, but no breaks", () => {
    service.begin("focus", 25, null);
    vi.advanceTimersByTime(10 * MINUTE);
    service.begin("break", 5, null);
    vi.advanceTimersByTime(5 * MINUTE);
    service.putAway();
    expect(focusedToday()).toBe(10);
  });

  it("can take longer, and starts afresh when it was over", () => {
    service.begin("focus", 15, "Taxes");
    service.extend(5);
    vi.advanceTimersByTime(20 * MINUTE);
    expect(focusedToday()).toBe(20);
    vi.advanceTimersByTime(60 * MINUTE);
    service.extend(5);
    expect(service.state().timer).toMatchObject({ about: "Taxes", isOver: false });
    vi.advanceTimersByTime(5 * MINUTE);
    expect(focusedToday()).toBe(25);
    expect(() => service.putAway()).not.toThrow();
    expect(() => service.extend(5)).toThrow(/no timer/);
  });

  it("goes on when the office was closed in between, and rings at once when that was too long", () => {
    service.begin("focus", 25, null);
    service.stop();
    vi.advanceTimersByTime(10 * MINUTE);
    open();
    expect(service.state().timer?.isOver).toBe(false);
    service.stop();
    vi.advanceTimersByTime(60 * MINUTE);
    open();
    vi.advanceTimersByTime(1);
    expect(service.state().timer?.isOver).toBe(true);
    expect(focusedToday()).toBe(25);
  });
});
