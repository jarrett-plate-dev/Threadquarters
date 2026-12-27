import { LONGEST_TIMER_MINUTES, minutesFocusedOn, type Timer, type TimerKind } from "@office/core";
import { useState } from "preact/hooks";
import { inWords, timeLeft } from "../../shared/timerWords.ts";
import { useAction, useOffice } from "../office.ts";
import { Panel, Problem } from "../shared/panel.tsx";
import { useNow } from "../shared/useNow.ts";
import { Meanwhile } from "./meanwhile.tsx";
import { aboutTimer, whenOver } from "./words.ts";

const FOCUS_MINUTES = [15, 25, 50, 90];
const USUAL_MINUTES = 25;
const BREAK_MINUTES = [5, 10, 15];
const A_LITTLE_MORE = 5;

/** Set your timer, see how long it still runs, and what waited for you in the meantime. */
export function TimerScreen() {
  const { timer, spells } = useOffice().store.timer.value;
  const today = minutesFocusedOn(new Date(), spells);
  return (
    <Panel title="Focus timer" about={<p>{today > 0 ? `You focused for ${inWords(today)} today.` : "The office doesn't ring for you while you focus."}</p>}>
      <div class="panel-body timer">
        {timer === null && <SetTimer about="" />}
        {timer?.isOver === false && <Running timer={timer} />}
        {timer?.isOver && <Over timer={timer} />}
      </div>
    </Panel>
  );
}

function SetTimer({ about: before }: { about: string }) {
  const { run, isBusy, problem } = useAction();
  const [about, setAbout] = useState(before);
  const [own, setOwn] = useState("");
  const start = (kind: TimerKind, minutes: number) => run({ do: "start-timer", kind, minutes, about: kind === "focus" ? about.trim() || null : null });
  const choices = (kind: TimerKind, all: number[]) => (
    <div class="timer-choices">
      {all.map((minutes) => (
        <button key={minutes} type="button" class={kind === "focus" && minutes === USUAL_MINUTES ? "main" : ""} disabled={isBusy} onClick={() => start(kind, minutes)}>
          {minutes} min
        </button>
      ))}
    </div>
  );
  return (
    <>
      <h2>Focus</h2>
      <input type="text" maxLength={200} aria-label="What do you want to get done?" placeholder="What do you want to get done?" value={about} onInput={({ currentTarget }) => setAbout(currentTarget.value)} />
      {choices("focus", FOCUS_MINUTES)}
      <form
        class="timer-own"
        onSubmit={(event) => {
          event.preventDefault();
          void start("focus", Number(own));
        }}
      >
        <label>
          Or <input type="number" min={1} max={LONGEST_TIMER_MINUTES} required value={own} onInput={({ currentTarget }) => setOwn(currentTarget.value)} /> minutes
        </label>
        <button type="submit" disabled={isBusy || own === ""}>
          Start
        </button>
      </form>
      <h2>Break</h2>
      {choices("break", BREAK_MINUTES)}
      <Problem text={problem} />
    </>
  );
}

function Running({ timer }: { timer: Timer }) {
  const { run, isBusy, problem } = useAction();
  const now = useNow();
  return (
    <>
      <p class={`timer-left is-${timer.kind}`} role="timer">
        {timeLeft(timer, now)}
      </p>
      <p class="timer-about">{aboutTimer(timer)}</p>
      <div class="timer-choices">
        <button type="button" disabled={isBusy} onClick={() => run({ do: "extend-timer", minutes: A_LITTLE_MORE })}>
          {A_LITTLE_MORE} min more
        </button>
        <button type="button" disabled={isBusy} onClick={() => run({ do: "stop-timer" })}>
          Stop
        </button>
      </div>
      <Problem text={problem} />
      <p class="empty">It runs in the office, not in this page: you can close it, and your phone shows the same time.</p>
    </>
  );
}

function Over({ timer }: { timer: Timer }) {
  return (
    <>
      <p class="timer-about">
        <strong>{whenOver(timer)}</strong> {timer.about}
      </p>
      <Meanwhile since={timer.startedAt} />
      <SetTimer about={timer.about ?? ""} />
    </>
  );
}
