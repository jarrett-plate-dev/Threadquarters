import type { ComponentChildren } from "preact";
import { ROOM_FOCUS } from "../../simulation/focus.ts";
import { useOffice } from "../office.ts";

interface PanelParts {
  title: string;
  about?: ComponentChildren;
  /** Beside the one that closes it. */
  buttons?: ComponentChildren;
  children: ComponentChildren;
}

/** The sheet on the right that the logbook, the cabinet and conversations open in. */
export function Panel({ title, about, buttons, children }: PanelParts) {
  const { focus } = useOffice();
  return (
    <section class="panel" aria-label={title}>
      <header class="panel-head">
        <div class="panel-title">
          <h1>{title}</h1>
          {about}
        </div>
        <div class="panel-buttons">
          {buttons}
          <button type="button" class="quiet" onClick={() => (focus.value = ROOM_FOCUS)}>
            Close <kbd>Esc</kbd>
          </button>
        </div>
      </header>
      {children}
    </section>
  );
}

export function Problem({ text }: { text: string | null }) {
  return text === null ? null : (
    <p class="problem" role="alert">
      {text}
    </p>
  );
}
