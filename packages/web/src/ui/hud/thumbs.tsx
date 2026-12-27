import { useOffice } from "../office.ts";

/** Shows what your thumb is doing: a ring where it came down, and a dot where it pushes. */
export function ThumbStick() {
  const push = useOffice().push.value;
  if (!push) return null;
  const { from, to } = push;
  return (
    <div class="hud-stick" style={{ left: `${from.x}px`, top: `${from.y}px` }} aria-hidden="true">
      <i style={{ transform: `translate(${to.x - from.x}px, ${to.y - from.y}px)` }} />
    </div>
  );
}

/** For the thumb you don't walk with. */
export function ThumbButtons() {
  const { hands } = useOffice();
  const { holding, isArmed, computer } = hands.atHand.value;
  if (holding) return null;
  if (computer === "held") {
    return (
      <div class="hud-thumb-buttons by-touch">
        <button type="button" class="is-big" onClick={hands.throwComputer}>
          Throw
        </button>
      </div>
    );
  }
  return (
    <div class="hud-thumb-buttons by-touch">
      <button type="button" onClick={hands.draw}>
        {isArmed ? "Put away" : "Pistol"}
      </button>
      <button type="button" class="is-big" onClick={isArmed ? hands.fire : hands.kick}>
        {isArmed ? "Fire" : "Kick"}
      </button>
    </div>
  );
}
