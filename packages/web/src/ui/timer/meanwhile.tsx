import { useOffice } from "../office.ts";
import { CardRow } from "../shared/cardRow.tsx";

/** Who came to need you since you started. */
export function Meanwhile({ since }: { since: string }) {
  const waiting = useOffice().store.cards.value.filter((card) => card.column === "needs-you" && card.since >= since);
  if (waiting.length === 0) return <p class="empty">Nobody needed you in the meantime.</p>;
  return (
    <div class="card-rows">
      <p>In the meantime:</p>
      <ul>
        {waiting.map((card) => (
          <CardRow key={card.id} card={card} />
        ))}
      </ul>
    </div>
  );
}
