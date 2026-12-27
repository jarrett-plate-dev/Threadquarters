import { USUAL_ORDER, type Project, type WorkOrder } from "@office/core";
import { useState } from "preact/hooks";
import { NobodyYet } from "../connect/nobodyYet.tsx";
import { useAction, useOffice } from "../office.ts";
import { Problem } from "../shared/panel.tsx";
import { TalkButton, TalkProblem, talkKeys, useTalking } from "../shared/talking.tsx";
import { ProjectSelect, WorkOrderFields, isComplete } from "./workOrderFields.tsx";

/** An empty note on the board. It unfolds into the form. */
export function NewNote() {
  const [isOpen, setOpen] = useState(false);
  if (isOpen) return <NoteForm close={() => setOpen(false)} />;
  return (
    <button type="button" class="note-new" onClick={() => setOpen(true)}>
      New note
    </button>
  );
}

/** Among the ones you typed and didn't send. */
const DRAFT = "new note";

/** Write something down for later, or put an agent on it right away. The project says which team it is for. */
export function NoteForm({ close }: { close: () => void }) {
  const { drafts, store, dictation } = useOffice();
  const { run, isBusy, problem } = useAction();
  const [last] = useState(lastTime);
  const [text, setText] = useState(drafts.get(DRAFT) ?? "");
  const [project, setProject] = useState(store.projects.value.find(({ source, id }) => source === last?.source && id === last.projectId) ?? null);
  const source = project?.source ?? store.sources.value[0]?.source;
  const knows = (model: string | null, team = source) => store.models.value.some((one) => one.source === team && one.id === model);
  // A model that is gone would show as nothing picked.
  const [order, setOrder] = useState<WorkOrder>(() => (last && knows(last.model) ? { ...USUAL_ORDER, model: last.model, effort: last.effort } : USUAL_ORDER));
  const isReady = !isBusy && source !== undefined && text.trim() !== "" && isComplete(order);

  const write = (value: string) => {
    setText(value);
    drafts.set(DRAFT, value);
  };
  const talking = useTalking(text, write);
  const pickProject = (picked: Project | null) => {
    setProject(picked);
    // Another team may not have that model.
    const isKnown = knows(order.model, picked?.source);
    setOrder({ model: isKnown ? order.model : null, effort: isKnown ? order.effort : null, worktree: picked ? order.worktree : null });
  };
  const add = async (start: boolean) => {
    await dictation.finish();
    const task = drafts.get(DRAFT)?.trim();
    if (source === undefined || !task || !(await run({ do: "add-note", source, text: task, projectId: project?.id ?? null, order, start }))) return;
    localStorage.setItem(LAST_TIME, JSON.stringify({ source, projectId: project?.id ?? null, model: order.model, effort: order.effort } satisfies LastTime));
    write("");
    close();
  };

  return (
    <form class="note-form" onSubmit={(event) => event.preventDefault()} onKeyDown={talkKeys(talking)}>
      <textarea
        ref={focusOnce}
        placeholder="What needs doing?"
        aria-label="What needs doing"
        value={text}
        onInput={({ currentTarget }) => {
          talking.stop();
          write(currentTarget.value);
        }}
      />
      <ProjectSelect project={project} pick={pickProject} />
      {source !== undefined && <WorkOrderFields source={source} project={project} order={order} change={setOrder} />}
      <div class="note-form-row note-form-buttons">
        <TalkButton talking={talking} />
        <button type="button" class="main" disabled={!isReady || !project} title={project ? "" : "Pick a project first"} onClick={() => add(true)}>
          {isBusy ? "One moment…" : "Start an agent"}
        </button>
        <button type="button" disabled={!isReady} onClick={() => add(false)}>
          Keep for later
        </button>
        <button type="button" class="quiet" onClick={close}>
          Cancel
        </button>
      </div>
      <TalkProblem />
      <NobodyYet />
      <Problem text={problem} />
    </form>
  );
}

const focusOnce = (field: HTMLElement | null): void => field?.focus({ preventScroll: true });

/** What you picked for your last note. Always in a folder: a worktree is a choice for one job. */
interface LastTime {
  source: string;
  projectId: string | null;
  model: string | null;
  effort: string | null;
}
/** In localStorage. */
const LAST_TIME = "office.lastNote";

function lastTime(): LastTime | null {
  const saved = localStorage.getItem(LAST_TIME);
  return saved === null ? null : JSON.parse(saved);
}
