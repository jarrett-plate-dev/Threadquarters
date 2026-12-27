import type { Card, Flag } from "@office/core";

/**
 * The look of the whiteboard. It exists twice, painted in the room and as a real page once you
 * stand in front of it, and the switch between the two should not show.
 */
export const BOARD_PIXELS = { width: 1760, height: 800 };
export const BOARD_LAYOUT = { header: 64, noteWidth: 156, noteHeight: 124, gap: 12, padding: 14, stripe: 5 };

export const BOARD_COLORS = { surface: "#dcd8cc", ink: "#33343a", line: "#b9b4a6" };

const FLAG_PAPER: Record<Flag, string> = {
  question: "#efa552",
  review: "#a7c77b",
  failed: "#e58a82",
  stopped: "#c2bdb0",
};

export function paperOf(card: Card): string {
  if (card.flag) return FLAG_PAPER[card.flag];
  if (card.column === "in-progress") return "#8dbbd8";
  if (card.kind === "note" && card.column === "backlog") return "#f0da78";
  return "#cbd3b8";
}
