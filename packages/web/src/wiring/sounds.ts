import { effect, type ReadonlySignal } from "@preact/signals";
import type { OfficeSimulation } from "../simulation/officeSimulation.ts";
import { CallForYou } from "../sound/callForYou.ts";
import { RoomSounds } from "../sound/roomSounds.ts";
import type { Play } from "../sound/sounds.ts";
import { Speaker } from "../sound/speaker.ts";
import { TimerBell } from "../sound/timerBell.ts";
import type { Office } from "../ui/office.ts";

/** In localStorage. */
const MUTED = "agent-office-muted";

export const wasMuted = (): boolean => localStorage.getItem(MUTED) === "yes";

/** `makeWay` is told when something is about to ring. */
export function makeItHeard({ store, muted }: Office, simulation: OfficeSimulation, isQuiet: ReadonlySignal<boolean>, makeWay: () => void): RoomSounds {
  const speaker = new Speaker();
  const ring: Play = (...sound) => {
    makeWay();
    speaker.play(...sound);
  };
  const callForYou = new CallForYou(ring);
  const timerBell = new TimerBell(ring);
  effect(() => {
    speaker.muted = isQuiet.value;
  });
  effect(() => {
    localStorage.setItem(MUTED, muted.value ? "yes" : "no");
  });
  effect(() => {
    if (!store.ready.value) return;
    const { timer } = store.timer.value;
    timerBell.hear(timer);
    callForYou.hear(store.agents.value.values(), timer?.kind === "focus" && !timer.isOver);
  });
  return new RoomSounds(simulation, speaker.play);
}
