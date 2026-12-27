import { ROOM_FOCUS } from "../../simulation/focus.ts";
import { useOffice } from "../office.ts";
import { Panel } from "../shared/panel.tsx";
import { NoteForm } from "./newNote.tsx";

/** A note for the board, from wherever you are. */
export function NoteSheet() {
  const { focus } = useOffice();
  return (
    <Panel title="Quick note" about={<p>It goes on the board under Backlog. Or an agent starts on it right away.</p>}>
      <div class="panel-body note-sheet">
        <NoteForm close={() => (focus.value = ROOM_FOCUS)} />
      </div>
    </Panel>
  );
}
