import { DatabaseSync } from "node:sqlite";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PresenceService } from "./presenceService.ts";
import { PresenceStore } from "./presenceStore.ts";

const MINUTE = 60_000;

let database: DatabaseSync;
let presence: PresenceService;
const open = () => (presence = new PresenceService(new PresenceStore(database)));
const later = (minutes: number) => vi.advanceTimersByTime(minutes * MINUTE);

beforeEach(() => {
  vi.useFakeTimers({ now: new Date("2026-05-04T10:00:00.000Z") });
  database = new DatabaseSync(":memory:");
  open();
});
afterEach(() => vi.useRealTimers());

describe("coming back", () => {
  it("is noticed after a while, also when the office was closed in between", () => {
    presence.seeYou();
    later(90);
    open();
    const heard = vi.fn();
    presence.changed.subscribe(heard);
    presence.seeYou();
    expect(heard).toHaveBeenCalledWith({ from: "2026-05-04T10:00:00.000Z", until: "2026-05-04T11:30:00.000Z" });
    expect(presence.away()).not.toBeNull();
    presence.putAway();
    expect(presence.away()).toBeNull();
  });

  it("is nothing special after a few minutes, or the first time ever", () => {
    presence.seeYou();
    for (const minutes of [20, 25, 10]) {
      later(minutes);
      presence.seeYou();
    }
    expect(presence.away()).toBeNull();
  });

  it("covers both times when you left again without looking", () => {
    presence.seeYou();
    later(60);
    presence.seeYou();
    later(60);
    presence.seeYou();
    expect(presence.away()).toEqual({ from: "2026-05-04T10:00:00.000Z", until: "2026-05-04T12:00:00.000Z" });
  });
});
