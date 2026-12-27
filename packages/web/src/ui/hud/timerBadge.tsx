import type { OfficeAction, Timer } from "@office/core";
import { timeLeft } from "../../shared/timerWords.ts";
import { useAction, useOffice } from "../office.ts";
import { useNow } from "../shared/useNow.ts";
import { Meanwhile } from "../timer/meanwhile.tsx";
import { aboutTimer, whenOver } from "../timer/words.ts";

const NEXT: Record<Timer["kind"], { words: string; action: OfficeAction }> = {
  focus: { words: "Take 5 min off", action: { do: "start-timer", kind: "break", minutes: 5, about: null } },
  break: { words: "Focus for 25 min", action: { do: "start-timer", kind: "focus", minutes: 25, about: null } },
};

/** Your timer, in the corner. */
export function TimerBadge() {
  const { store, focus } = useOffice();
  const { timer } = store.timer.value;
  if (timer?.isOver) return <TimeIsUp timer={timer} />;
  return (
    <button type="button" class={`hud-timer ${timer ? `is-${timer.kind}` : ""}`} onClick={() => (focus.value = { on: "timer" })}>
      {timer ? <TimeLeft timer={timer} /> : "Focus timer"} <kbd>T</kbd>
    </button>
  );
}

function TimeLeft({ timer }: { timer: Timer }) {
  const now = useNow();
  return (
    <>
      <span>{aboutTimer(timer)}</span>
      <strong role="timer">{timeLeft(timer, now)}</strong>
    </>
  );
}

function TimeIsUp({ timer }: { timer: Timer }) {
  const { focus } = useOffice();
  const { run, isBusy } = useAction();
  const next = NEXT[timer.kind];
  return (
    <section class="hud-card" aria-label="Your timer">
      <p role="alert">
        <strong>{whenOver(timer)}</strong> {timer.about}
      </p>
      {timer.kind === "focus" && <Meanwhile since={timer.startedAt} />}
      <div class="timer-choices">
        <button type="button" class="main" disabled={isBusy} onClick={() => run(next.action)}>
          {next.words}
        </button>
        <button type="button" onClick={() => (focus.value = { on: "timer" })}>
          Other…
        </button>
        <button type="button" class="quiet" disabled={isBusy} onClick={() => run({ do: "stop-timer" })}>
          Close
        </button>
      </div>
    </section>
  );
}
