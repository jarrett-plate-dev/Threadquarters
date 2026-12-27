import type { Focus } from "../../simulation/focus.ts";
import { whatToConnect } from "../connect/whatToConnect.ts";
import { useOffice, type AtHand } from "../office.ts";

const USE: Partial<Record<Focus["on"], string>> = {
  board: "Use the whiteboard",
  cabinet: "Look through the recommendations",
  logbook: "Read the logbook",
  meeting: "Call a meeting",
  radio: "Turn on the radio",
  fight: "Put up a fight night",
  shop: "See what's for sale",
};
const USABLE = { use: "Use the", stroke: "Stroke the", "get up": "Leave the" } as const;

/** What you can do from where you stand. */
export function Prompts() {
  const { holding, computer } = useOffice().hands.atHand.value;
  return <div class="hud-prompts">{holding ? <Holding {...holding} /> : computer === "held" ? <Loaded /> : <Nearby />}</div>;
}

function Nearby() {
  const { withinReach, focus, hands } = useOffice();
  const near = withinReach.value;
  const use = useWordsFor(near);
  const { piece, broken, hasTarget, isArmed, usable } = hands.atHand.value;
  return (
    <>
      <Nonsense />
      <div class="hud-prompts-more">
        {broken && (
          <button type="button" onClick={hands.repair}>
            <kbd>R</kbd> Repair the {broken}
          </button>
        )}
        {hasTarget && (
          <button type="button" class="with-keys" onClick={isArmed ? hands.fire : hands.kick}>
            <kbd>F</kbd> {isArmed ? "Terminate them" : "Kick them out"}
          </button>
        )}
        {isArmed && (
          <button type="button" class="with-keys" onClick={hands.draw}>
            <kbd>P</kbd> Put it away
          </button>
        )}
        {usable && (
          <button type="button" onClick={hands.use}>
            <kbd>X</kbd> {USABLE[usable.how]} {usable.name}
          </button>
        )}
        {piece && (
          <button type="button" onClick={hands.pickUp}>
            <kbd>G</kbd> Move the {piece}
          </button>
        )}
      </div>
      <div role="status">
        {near && use && (
          <button type="button" class="hud-prompt" onClick={() => (focus.value = near)}>
            <kbd>E</kbd> {use}
          </button>
        )}
      </div>
    </>
  );
}

/** What nobody needs, but is there. */
function Nonsense() {
  const { hands } = useOffice();
  const { computer, desk } = hands.atHand.value;
  return (
    <div class="hud-prompts-more is-nonsense">
      {computer === "near" && (
        <button type="button" onClick={hands.grabComputer}>
          <kbd>C</kbd> Grab the computer
        </button>
      )}
      {desk === "whole" && (
        <button type="button" onClick={hands.lightDesk}>
          <kbd>B</kbd> Set the desk on fire
        </button>
      )}
      {desk === "burning" && (
        <button type="button" class="main" onClick={hands.putOutFire}>
          <kbd>R</kbd> Put out the fire
        </button>
      )}
    </div>
  );
}

/** With somebody's computer in your arms. */
function Loaded() {
  const { throwComputer, putComputerBack } = useOffice().hands;
  return (
    <>
      <p role="status">You have a computer in your arms</p>
      <div class="hud-prompts-more">
        <button type="button" onClick={throwComputer}>
          <kbd>F</kbd> Throw it
        </button>
        <button type="button" onClick={putComputerBack}>
          <kbd>E</kbd> Put it back
        </button>
      </div>
    </>
  );
}

function useWordsFor(near: Focus | null): string | null {
  const { store, meeting, radio } = useOffice();
  if (near === null || !store.ready.value) return null;
  if (near.on === "meeting" && meeting.people.value.length > 0) return "Back to the table";
  if (near.on === "radio" && radio.reception.value === "playing") return "Change the station";
  if (near.on === "connect" || near.on === "free-desk") return `Connect ${whatToConnect(store)}`;
  return near.on === "talk" ? `Talk to ${store.agents.value.get(near.leadId)?.name ?? "them"}` : (USE[near.on] ?? null);
}

function Holding({ name, fits }: NonNullable<AtHand["holding"]>) {
  const { putDown, turn, letGo } = useOffice().hands;
  return (
    <>
      <p role="status">{fits ? `You're carrying the ${name}` : `The ${name} would be in the way here`}</p>
      <div class="hud-prompts-more">
        <button type="button" disabled={!fits} onClick={putDown}>
          <kbd>E</kbd> Put it down
        </button>
        <button type="button" onClick={turn}>
          <kbd>R</kbd> Turn it
        </button>
        <button type="button" onClick={letGo}>
          <kbd>Esc</kbd> Never mind
        </button>
      </div>
    </>
  );
}
