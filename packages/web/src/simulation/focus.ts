import type { AgentId, Half } from "@office/core";
import type { StationId } from "./floorPlan.ts";

/** Sheets you can open from anywhere: your timer, jotting something down, the radio, who fights whom, what there is to buy, and what all the keys do. */
export type Sheet = "timer" | "note" | "radio" | "fight" | "shop" | "help";

/** What has your attention. */
export type Focus =
  | { on: "room" }
  | { on: StationId }
  | { on: "meeting" }
  | { on: Sheet }
  | { on: "talk"; leadId: AgentId }
  /** Letting a team in, on the side where you stand. Null when you don't stand at a door. */
  | { on: "connect"; half: Half | null }
  /** The same, on the computer of a desk nobody has. */
  | { on: "free-desk"; desk: number; half: Half };

export const ROOM_FOCUS: Focus = { on: "room" };

function whichOne(focus: Focus | null): AgentId | number | null {
  switch (focus?.on) {
    case "talk":
      return focus.leadId;
    case "connect":
      return focus.half;
    case "free-desk":
      return focus.desk;
    default:
      return null;
  }
}

export const isSameFocus = (a: Focus | null, b: Focus | null): boolean => a?.on === b?.on && whichOne(a) === whichOne(b);
