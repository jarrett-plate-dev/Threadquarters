import { minutesBetween, type Card } from "@office/core";
import { isNothingNew, whileYouWereAway } from "../../shared/awayNews.ts";
import { inWords } from "../../shared/timerWords.ts";
import { useAction, useOffice } from "../office.ts";
import { CardRow } from "../shared/cardRow.tsx";

/** What happened while you weren't here. It waits in the corner until you close it, on every device. */
export function AwaySummary() {
  const { store, focus } = useOffice();
  const { run, isBusy } = useAction();
  const away = store.away.value;
  if (away === null) return null;
  const news = whileYouWereAway(away, store.cards.value, store.agents.value, store.recommendations.value);
  if (isNothingNew(news)) return null;
  const working = [...store.agents.value.values()].filter(({ leadId, state }) => leadId === null && state === "working").length;
  return (
    <section class="hud-card" aria-label="While you were away">
      <p>
        <strong>While you were away</strong> for {inWords(minutesBetween(away.from, away.until))}
      </p>
      <div class="card-rows">
        <Group title="Need an answer" cards={news.waiting} />
        <Group title="Got stuck" cards={news.failed} />
        <Group title="Finished" cards={news.finished} />
        <Group title="Started and still at it" cards={news.started} />
      </div>
      {news.recommendations > 0 && (
        <button type="button" class="link" onClick={() => (focus.value = { on: "cabinet" })}>
          {news.recommendations === 1 ? "1 new recommendation" : `${news.recommendations} new recommendations`}
        </button>
      )}
      {working > news.started.length && <p class="empty">{working} working right now</p>}
      <div class="timer-choices">
        <button type="button" class="main" onClick={() => (focus.value = { on: "meeting" })}>
          Call a meeting
        </button>
        <button type="button" class="quiet" disabled={isBusy} onClick={() => run({ do: "close-away" })}>
          Close
        </button>
      </div>
    </section>
  );
}

function Group({ title, cards }: { title: string; cards: Card[] }) {
  if (cards.length === 0) return null;
  return (
    <>
      <h2>
        {title} ({cards.length})
      </h2>
      <ul>
        {cards.map((card) => (
          <CardRow key={card.id} card={card} />
        ))}
      </ul>
    </>
  );
}
