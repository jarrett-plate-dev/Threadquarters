import type { Timer } from "@office/core";
import { expect, it } from "vitest";
import { tabTitle } from "./tabTitle.ts";
import { inWords, timeLeft } from "./timerWords.ts";

const NOW = Date.parse("2026-01-01T10:00:00Z");
const timer: Timer = { kind: "focus", about: null, startedAt: "2026-01-01T10:00:00Z", endsAt: "2026-01-01T10:25:00Z", isOver: false };

it("counts down from all of its time to nothing", () => {
  expect(timeLeft(timer, NOW)).toBe("25:00");
  expect(timeLeft(timer, NOW + 1)).toBe("25:00");
  expect(timeLeft(timer, NOW + 1000)).toBe("24:59");
  expect(timeLeft(timer, NOW + 60 * 60_000)).toBe("0:00");
  expect(timeLeft({ endsAt: "2026-01-01T11:05:00Z" }, NOW)).toBe("1:05:00");
});

it("says how long you focused", () => {
  expect([25, 60, 75].map(inWords)).toEqual(["25 min", "1 h", "1 h 15 min"]);
});

it("tells another tab who needs you and how long you still have", () => {
  expect(tabTitle({ needYou: 0, timer: null }, NOW)).toBe("Threadquarters");
  expect(tabTitle({ needYou: 2, timer }, NOW + 61_000)).toBe("(2) 24 min Threadquarters");
  expect(tabTitle({ needYou: 0, timer: { ...timer, isOver: true } }, NOW)).toBe("Time is up Threadquarters");
});
