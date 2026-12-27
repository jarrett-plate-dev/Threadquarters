import { COLUMNS, COLUMN_TITLES, type Card, type Destination, type Flag } from "@office/core";
import { useState } from "preact/hooks";
import { paperOf } from "../../shared/boardLook.ts";
import { useOffice } from "../office.ts";
import { ago } from "../shared/time.ts";
import { canMove } from "./cardMoves.ts";
import { describeOrder } from "./workOrderFields.tsx";

const FLAG_WORDS: Record<Flag, string> = { question: "Question", review: "Check this", failed: "Failed", stopped: "Stopped" };

/** Drag it, open it, or move it from its menu. An agent's note opens the conversation; your own unfolds. */
export function StickyNote({ card }: { card: Card }) {
  const { store, marks, focus, cardMoves } = useOffice();
  const [isUnfolded, setUnfolded] = useState(false);
  const { agentId, source } = card;
  const open = () => (agentId === null ? setUnfolded(!isUnfolded) : (focus.value = { on: "talk", leadId: agentId }));
  const isInHand = cardMoves.inHand.value?.card.id === card.id || cardMoves.moving.value.has(card.id);
  const team = marks.value.get(source);
  const project = store.projects.value.find((one) => one.id === card.projectId && one.source === source)?.name;
  const order = card.order && describeOrder(card.order, store.models.value.filter((model) => model.source === source));

  return (
    <article
      class={`note ${team ? "has-team" : ""} ${isUnfolded ? "is-unfolded" : ""} ${isInHand ? "is-in-hand" : ""}`}
      style={{ background: paperOf(card), "--team": team?.color }}
    >
      <button
        type="button"
        class="note-text"
        title={card.title}
        onPointerDown={(event) => cardMoves.pickUp(event, card, open)}
        onKeyDown={(event) => event.key === "Enter" && open()}
      >
        {card.title}
      </button>
      {isUnfolded && order && <p class="note-order">{order}</p>}
      <footer>
        <span class="note-about">{[team?.place, card.flag ? FLAG_WORDS[card.flag] : project].filter(Boolean).join(" · ")}</span>
        <time dateTime={card.since}>{ago(card.since)}</time>
        <MoveMenu card={card} />
      </footer>
    </article>
  );
}

/** The way to move a card without dragging. */
function MoveMenu({ card }: { card: Card }) {
  const { cardMoves } = useOffice();
  const destinations = [...COLUMNS, "archive" as const].filter((to) => canMove(card, to));
  if (destinations.length === 0) return null;
  return (
    <select
      aria-label={`Move "${card.title}"`}
      value=""
      onChange={({ currentTarget }) => {
        const to = currentTarget.value as Destination;
        currentTarget.value = "";
        void cardMoves.move(card, to);
      }}
    >
      <option value="" disabled>
        Move
      </option>
      {destinations.map((to) => (
        <option key={to} value={to}>
          {COLUMN_TITLES[to]}
        </option>
      ))}
    </select>
  );
}

/** The card stuck to your pointer. Lives outside the board, so it can leave it. */
export function NoteInHand() {
  const held = useOffice().cardMoves.inHand.value;
  if (!held) return null;
  return (
    <div class="note-in-hand" style={{ background: paperOf(held.card), left: `${held.x}px`, top: `${held.y}px` }}>
      {held.card.title}
    </div>
  );
}
