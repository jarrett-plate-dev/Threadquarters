import type { Timer, TimerKind } from "@office/core";

export const TIMER_COLORS: Record<TimerKind, string> = { focus: "#c8452f", break: "#4f9a63" };

/** "24:59", or "1:05:00" for more than an hour. Rounded up, so it starts with all of its time and ends at nothing. */
export function timeLeft({ endsAt }: Pick<Timer, "endsAt">, now = Date.now()): string {
  const seconds = Math.max(0, Math.ceil((Date.parse(endsAt) - now) / 1000));
  const [hours, minutes] = [Math.floor(seconds / 3600), Math.floor((seconds % 3600) / 60)];
  const two = (value: number) => String(value).padStart(2, "0");
  return hours > 0 ? `${hours}:${two(minutes)}:${two(seconds % 60)}` : `${minutes}:${two(seconds % 60)}`;
}

/** "1 h 15 min". */
export function inWords(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  if (hours === 0) return `${minutes} min`;
  return minutes % 60 === 0 ? `${hours} h` : `${hours} h ${minutes % 60} min`;
}
