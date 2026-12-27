const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** "4 min", "3 h", "2 days": short enough for a sticky note. */
export function ago(at: string, now = Date.now()): string {
  const passed = now - Date.parse(at);
  if (passed < MINUTE) return "just now";
  if (passed < HOUR) return `${Math.floor(passed / MINUTE)} min`;
  if (passed < DAY) return `${Math.floor(passed / HOUR)} h`;
  const days = Math.floor(passed / DAY);
  return days === 1 ? "1 day" : `${days} days`;
}

export const clock = (at: string): string => new Date(at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

export const day = (at: string): string => new Date(at).toLocaleDateString([], { weekday: "long", day: "numeric", month: "long" });
