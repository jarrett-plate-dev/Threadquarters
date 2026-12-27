import { useEffect, useRef } from "preact/hooks";
import { useOffice } from "../office.ts";
import { Problem } from "./panel.tsx";

const WORDS = { off: "Talk", opening: "One moment…", listening: "Stop", writing: "Writing…" };

export interface Talking {
  /** What you say goes behind what the box says already. */
  toggle: () => void;
  /** For when you type or pick something instead. The words you have stay. */
  stop: () => void;
}

/** Lets you talk into a text box instead of typing. Leaving the box ends it. */
export function useTalking(text: string, write: (text: string) => void): Talking {
  const { dictation } = useOffice();
  const stop = useRef(() => dictation.drop());
  useEffect(() => stop.current, []);
  const toggle = () => {
    if (!dictation.isPossible) return;
    if (dictation.phase.value !== "off") return void dictation.finish();
    const before = text.trimEnd();
    dictation.start((words) => write([before, words].filter((part) => part !== "").join(" ")));
  };
  return { toggle, stop: stop.current };
}

/** The same keys as in T3 Code. For a form around the box and its button. */
export const talkKeys = ({ toggle }: Talking) => (event: KeyboardEvent): void => {
  if (event.code !== "KeyD" || !event.shiftKey || !(event.ctrlKey || event.metaKey)) return;
  event.preventDefault();
  if (!event.repeat) toggle();
};

export function TalkButton({ talking }: { talking: Talking }) {
  const { isPossible, phase, loudness } = useOffice().dictation;
  if (!isPossible) return null;
  const isOn = phase.value === "listening";
  return (
    <button
      type="button"
      class={`talk-button ${isOn ? "is-on" : ""}`}
      style={isOn ? { "--loudness": loudness.value.toFixed(2) } : {}}
      aria-pressed={isOn}
      disabled={phase.value === "writing"}
      title="Talk instead of type (Ctrl + Shift + D)"
      onClick={talking.toggle}
    >
      <svg viewBox="0 0 16 16" aria-hidden="true">
        <rect x="5.5" y="1" width="5" height="8.5" rx="2.5" />
        <path d="M3 7.5a5 5 0 0 0 10 0M8 12.5V15" />
      </svg>
      {WORDS[phase.value]}
    </button>
  );
}

export function TalkProblem() {
  return <Problem text={useOffice().dictation.problem.value} />;
}
