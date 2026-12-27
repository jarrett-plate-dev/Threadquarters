import { ROOM_FOCUS } from "../../simulation/focus.ts";
import { useOffice } from "../office.ts";
import { canMove } from "./cardMoves.ts";
import { NoteInHand } from "./stickyNote.tsx";

/** Around the board: the way back, the archive, and what went wrong. */
export function BoardOverlay() {
  const { focus, cardMoves } = useOffice();
  const held = cardMoves.inHand.value;
  const mood = !held || !canMove(held.card, "archive") ? "" : held.over === "archive" ? "is-target" : "is-open";
  return (
    <div class="board-overlay">
      <button type="button" class="quiet board-back" onClick={() => (focus.value = ROOM_FOCUS)}>
        Step back <kbd>Esc</kbd>
      </button>
      {cardMoves.problem.value && (
        <p class="board-problem" role="alert">
          {cardMoves.problem.value}
        </p>
      )}
      <div class={`board-archive ${mood}`} data-drop="archive">
        {held ? "Drop here to archive" : "Drag a note to another column, or here to archive it"}
      </div>
      <NoteInHand />
    </div>
  );
}
