import { useEffect, useState } from "preact/hooks";

/** The time, for as long as this is on the screen. Often enough that a countdown never skips a second. */
export function useNow(everyMs = 250): number {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const clock = setInterval(() => setNow(Date.now()), everyMs);
    return () => clearInterval(clock);
  }, [everyMs]);
  return now;
}
