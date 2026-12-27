import type { AgentId } from "@office/core";
import { useEffect, useRef, useState } from "preact/hooks";
import { useAction, useOffice } from "../office.ts";
import { Problem } from "../shared/panel.tsx";
import { TalkButton, TalkProblem, talkKeys, useTalking } from "../shared/talking.tsx";
import { isTouchScreen } from "../shared/touch.ts";

/** They only fill the box, so you can still change them before they go out. */
const QUICK_ASKS: { label: string; text: string }[] = [
  { label: "Run the tests", text: "Run the tests and tell me exactly what passes and what fails." },
  { label: "Write a test", text: "Write a test for what you just changed, and show me that it fails without the change." },
  { label: "How far are you?", text: "Give me a short status: what is done, what is left, and is anything in the way?" },
  { label: "Check your work", text: "Go over your own work once more. Look for mistakes and things you left out, and tell me what you find." },
];

export function MessageBox({ leadId, leadName }: { leadId: AgentId; leadName: string }) {
  const { drafts, dictation } = useOffice();
  const { run, isBusy, problem } = useAction();
  const [text, setText] = useState(drafts.get(leadId) ?? "");
  const field = useRef<HTMLTextAreaElement>(null);
  const takeFocus = () => {
    if (!isTouchScreen) field.current?.focus({ preventScroll: true });
  };
  useEffect(takeFocus, []);

  const write = (value: string) => {
    setText(value);
    drafts.set(leadId, value);
  };
  const talking = useTalking(text, write);
  const type = (value: string) => {
    talking.stop();
    write(value);
  };
  /** Also while you talk: then your last words go along. */
  const send = async () => {
    if (isBusy) return;
    await dictation.finish();
    const message = drafts.get(leadId)?.trim();
    if (!message) return;
    if (await run({ do: "ask", agentId: leadId, text: message })) write("");
    takeFocus();
  };

  return (
    <form
      class="message-box"
      onSubmit={(event) => {
        event.preventDefault();
        void send();
      }}
      onKeyDown={talkKeys(talking)}
    >
      <div class="quick-asks">
        {QUICK_ASKS.map(({ label, text: ask }) => (
          <button
            key={label}
            type="button"
            onClick={() => {
              type(ask);
              takeFocus();
            }}
          >
            {label}
          </button>
        ))}
      </div>
      <textarea
        ref={field}
        rows={3}
        placeholder="Ask or answer something"
        aria-label={`Message to ${leadName}`}
        value={text}
        onInput={({ currentTarget }) => type(currentTarget.value)}
        onKeyDown={(event) => {
          // A phone has no Shift + Enter, so there Enter is a new line and the button sends.
          if (event.key !== "Enter" || event.shiftKey || event.isComposing || isTouchScreen) return;
          event.preventDefault();
          void send();
        }}
      />
      <footer>
        <TalkButton talking={talking} />
        <span class="with-keys">{dictation.phase.value === "listening" ? "Enter sends what you say" : "Shift + Enter for a new line"}</span>
        <button type="submit" class="main" disabled={isBusy || !text.trim()}>
          {isBusy ? "Sending…" : "Send"}
        </button>
      </footer>
      <TalkProblem />
      <Problem text={problem} />
    </form>
  );
}
