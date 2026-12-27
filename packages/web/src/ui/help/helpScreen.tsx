import { whatToConnect } from "../connect/whatToConnect.ts";
import { useAction, useOffice } from "../office.ts";
import { Panel, Problem } from "../shared/panel.tsx";

const KEYS: [keys: string, what: string][] = [
  ["W A S D", "Walk. The arrows work too"],
  ["E", "Use what is in front of you: an agent, the board, the meeting table, the cabinet, the logbook, the radio, the poster, the sign, a locked door, an empty desk"],
  ["X", "Try something yourself: a bed, the punching bag, a workbench. Or stroke a pet"],
  ["O", "The shop: more office, furniture, pets and looks for the coins your agents earn"],
  ["N", "Go to the next agent who needs you"],
  ["Ctrl Shift D", "Talk into a message or a note instead of typing"],
  ["Q", "Write a quick note"],
  ["T", "Focus timer"],
  ["L", "Radio"],
  ["G", "Pick up furniture, and put it down again"],
  ["R", "Turn what you carry, repair a wall, or put out a fire"],
  ["F", "Kick an agent out of the building, or a hole in the wall"],
  ["P", "Take out your pistol, or put it away. F fires it"],
  ["C", "Grab somebody's computer. F throws it, best at a window"],
  ["B", "Set a desk on fire"],
  ["V", "Fight night: two agents settle something in the ring"],
  ["M", "Turn the sound on or off"],
  ["H", "This list"],
  ["Esc", "Step back"],
];

/** What you can do in the office, and tidying up after it. */
export function HelpScreen() {
  return (
    <Panel title="What you can do here" about={<p>You can also click or tap on people and things. The mouse wheel, or two fingers, takes you closer or further away.</p>}>
      <div class="panel-body help">
        <dl class="with-keys">
          {KEYS.map(([keys, what]) => (
            <div key={keys}>
              <dt>
                {keys.split(" ").map((key) => (
                  <kbd key={key}>{key}</kbd>
                ))}
              </dt>
              <dd>{what}</dd>
            </div>
          ))}
        </dl>
        <Shortcuts />
        <p class="empty">It's all for fun. Whoever you kick out or shoot is back on their chair in a moment, there is a new computer on the desk, and a fire goes out by itself. The real agents never notice and work on.</p>
        <Computers />
        <TidyUp />
      </div>
    </Panel>
  );
}

/** What has a key, but nothing in the room to tap on. */
function Shortcuts() {
  const { focus } = useOffice();
  return (
    <div class="by-touch">
      <p>Push with your thumb to walk, pinch to zoom. With Talk you can say a message instead of typing it.</p>
      <div class="help-buttons">
        <button type="button" onClick={() => (focus.value = { on: "note" })}>
          Write a quick note
        </button>
        <button type="button" onClick={() => (focus.value = { on: "timer" })}>
          Focus timer
        </button>
        <button type="button" onClick={() => (focus.value = { on: "radio" })}>
          Radio
        </button>
        <button type="button" onClick={() => (focus.value = { on: "fight" })}>
          Fight night
        </button>
        <button type="button" onClick={() => (focus.value = { on: "shop" })}>
          Shop
        </button>
      </div>
    </div>
  );
}

/** Every team that works here, and the way to let another one in. */
function Computers() {
  const { store, focus } = useOffice();
  const teams = store.sources.value;
  return (
    <>
      <h2>Computers</h2>
      <p>{teams.length === 0 ? "None yet" : teams.map(({ place, state }) => (state === "connected" ? place : `${place} (not reachable)`)).join(", ")}</p>
      <div class="help-buttons">
        <button type="button" onClick={() => (focus.value = { on: "connect", half: null })}>
          Connect {whatToConnect(store)}
        </button>
      </div>
    </>
  );
}

function TidyUp() {
  const { run, isBusy, problem } = useAction();
  const { moved, holes } = useOffice().store.room.value;
  const hasMoved = Object.keys(moved).length > 0;
  return (
    <>
      <h2>Tidy up</h2>
      <div class="help-buttons">
        <button type="button" disabled={isBusy || holes.length === 0} onClick={() => run({ do: "repair-wall", holeId: null })}>
          {holes.length === 0 ? "All the walls are whole" : "Repair all the walls"}
        </button>
        <button type="button" disabled={isBusy || !hasMoved} onClick={() => run({ do: "put-furniture-back" })}>
          {hasMoved ? "Put all the furniture back" : "All the furniture is where it was"}
        </button>
      </div>
      <Problem text={problem} />
    </>
  );
}
