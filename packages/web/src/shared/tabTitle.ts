import type { Timer } from "@office/core";

/** The title of the browser tab: how many need you and how long your timer still runs, for when you look at another tab. */
export function tabTitle({ needYou, timer }: { needYou: number; timer: Timer | null }, now = Date.now()): string {
  const left =
    timer === null ? []
    : timer.isOver ? ["Time is up"]
    : [`${Math.max(1, Math.ceil((Date.parse(timer.endsAt) - now) / 60_000))} min`];
  return [...(needYou > 0 ? [`(${needYou})`] : []), ...left, "Threadquarters"].join(" ");
}
