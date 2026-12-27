import { useOffice, type Bout, type Boxer } from "../office.ts";

/** Who fights whom, how much they have left, and in the end who is right. */
export function FightCard() {
  const { bout } = useOffice().fights;
  if (!bout.value) return null;
  const { question, boxers } = bout.value;
  return (
    <section class="hud-fight" aria-label="Fight night">
      {question && <h2>{question}</h2>}
      <div class="fight-bars">
        <Bar boxer={boxers[0]} corner="is-red" />
        <strong aria-hidden="true">VS</strong>
        <Bar boxer={boxers[1]} corner="is-blue" />
      </div>
      <Result bout={bout.value} />
    </section>
  );
}

function Bar({ boxer: { name, says, health }, corner }: { boxer: Boxer; corner: "is-red" | "is-blue" }) {
  return (
    <div class={`fight-bar ${corner}`}>
      <p>
        <span>{name}</span>
      </p>
      <div role="meter" aria-label={`What ${name} has left`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={health}>
        <i style={{ width: `${health}%` }} />
      </div>
      {says && <small>{says}</small>}
    </div>
  );
}

function Result({ bout: { boxers, winner, isOn } }: { bout: Bout }) {
  const { fights } = useOffice();
  if (winner === null) return null;
  const { name, says } = boxers[winner];
  return (
    <>
      <p class="fight-result" role="status">
        {says ? `“${name}” wins. So it's settled: ${says}.` : `“${name}” wins, and is right.`}
      </p>
      {!isOn && (
        <div class="fight-after">
          <button type="button" onClick={fights.rematch}>
            Rematch
          </button>
          <button type="button" class="quiet" onClick={fights.close}>
            Close
          </button>
        </div>
      )}
    </>
  );
}
