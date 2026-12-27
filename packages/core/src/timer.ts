/** Time you set aside to focus, or to take a break. There is one of you, so there is one timer. */
export const TIMER_KINDS = ["focus", "break"] as const;
export type TimerKind = (typeof TIMER_KINDS)[number];

export interface Timer {
  kind: TimerKind;
  /** What you want to get done. */
  about: string | null;
  startedAt: string;
  endsAt: string;
  /** It has rung. It stays until you put it away or start another. */
  isOver: boolean;
}

/** Time you really focused. */
export interface FocusSpell {
  endedAt: string;
  minutes: number;
}

export interface TimerState {
  timer: Timer | null;
  /** Of the last day or so. */
  spells: readonly FocusSpell[];
}

export const LONGEST_TIMER_MINUTES = 240;

const MINUTE_MS = 60_000;

export const minutesBetween = (from: string, to: string): number => Math.round((Date.parse(to) - Date.parse(from)) / MINUTE_MS);

export function minutesFocusedOn(day: Date, spells: readonly FocusSpell[]): number {
  return spells.filter(({ endedAt }) => new Date(endedAt).toDateString() === day.toDateString()).reduce((sum, { minutes }) => sum + minutes, 0);
}
