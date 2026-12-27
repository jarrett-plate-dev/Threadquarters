import { COLUMNS, COLUMN_TITLES, decideMove, type Card, type Column } from "@office/core";
import { useOffice } from "../office.ts";
import { NewNote } from "./newNote.tsx";
import { StickyNote } from "./stickyNote.tsx";

const NOTHING_HERE: Record<Column, string> = {
  "needs-you": "Nobody needs you.",
  backlog: "",
  "in-progress": "Nobody is working.",
  today: "Nothing signed off yet today.",
  week: "Nothing from the last seven days.",
};

/** The whiteboard once you stand in front of it. It hangs in the room, over the painted one. */
export function BoardScreen() {
  const { store, notesOnTheWay } = useOffice();
  const onTheWay = new Set(notesOnTheWay.value);
  const cards = store.cards.value.filter(({ agentId }) => agentId === null || !onTheWay.has(agentId));
  return (
    <div class="board">
      {COLUMNS.map((column) => (
        <BoardColumn key={column} column={column} cards={cards.filter((card) => card.column === column)} />
      ))}
    </div>
  );
}

function BoardColumn({ column, cards }: { column: Column; cards: Card[] }) {
  const held = useOffice().cardMoves.inHand.value;
  const decision = held && decideMove(held.card, column);
  const mood = !decision ? "" : "refused" in decision ? "is-closed" : held.over === column ? "is-target" : "is-open";
  return (
    <section class={`board-column ${mood}`} data-drop={column} aria-label={COLUMN_TITLES[column]}>
      <h2>
        {COLUMN_TITLES[column]} {cards.length > 0 && <span>{cards.length}</span>}
      </h2>
      <div class="board-notes">
        {column === "backlog" && <NewNote />}
        {cards.map((card) => (
          <StickyNote key={card.id} card={card} />
        ))}
        {cards.length === 0 && <p class="board-empty">{NOTHING_HERE[column]}</p>}
      </div>
    </section>
  );
}
