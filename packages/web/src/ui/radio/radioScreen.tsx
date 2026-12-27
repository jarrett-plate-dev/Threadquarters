import type { Station } from "@office/core";
import { useState } from "preact/hooks";
import { PRESETS } from "../../shared/stations.ts";
import { messageOf, useOffice, type RadioSet } from "../office.ts";
import { Panel, Problem } from "../shared/panel.tsx";

const RECEPTION = {
  off: "Turned off",
  tuning: "Tuning in…",
  playing: "Playing",
  silent: "This one doesn't come through right now. Try another.",
} satisfies Record<RadioSet["reception"]["value"], string>;

/** The radio by the couch: a button for every mood, and a search through all the others there are. */
export function RadioScreen() {
  const { found } = useOffice().radio;
  return (
    <Panel title="Radio" about={<p>It gets quieter as you walk away, and makes way when an agent needs you.</p>}>
      <div class="panel-body radio">
        <NowOn />
        <ul class="radio-presets">
          {PRESETS.map(({ mood, station }) => (
            <StationButton key={mood} station={station} title={mood} about={station.name} />
          ))}
        </ul>
        {found.value.length > 0 && (
          <>
            <h2>You found</h2>
            <Stations list={found.value} />
          </>
        )}
        <Search />
      </div>
    </Panel>
  );
}

function NowOn() {
  const { station, reception, volume, canSetVolume, turnOn, turnOff } = useOffice().radio;
  const isOn = reception.value === "tuning" || reception.value === "playing";
  return (
    <section class={`radio-now ${isOn ? "is-on" : ""}`}>
      <div>
        <strong>{station.value.name}</strong>
        <p role="status">{RECEPTION[reception.value]}</p>
      </div>
      <button type="button" class={isOn ? "" : "main"} onClick={isOn ? turnOff : () => turnOn(station.value)}>
        {isOn ? "Turn off" : "Turn on"}
      </button>
      {canSetVolume ? (
        <label>
          Volume
          <input type="range" min={0} max={1} step={0.02} value={volume.value} onInput={({ currentTarget }) => (volume.value = Number(currentTarget.value))} />
        </label>
      ) : (
        <p class="empty">The buttons on the side of your phone set the volume.</p>
      )}
    </section>
  );
}

function StationButton({ station, title, about }: { station: Station; title: string; about: string }) {
  const { radio } = useOffice();
  const isOn = radio.reception.value !== "off" && radio.station.value.id === station.id;
  return (
    <li>
      <button type="button" class="card-row" aria-pressed={isOn} onClick={() => radio.turnOn(station)}>
        <strong>{title}</strong>
        <span>{about}</span>
      </button>
    </li>
  );
}

function Stations({ list }: { list: Station[] }) {
  return (
    <ul class="radio-found">
      {list.map((station) => (
        <StationButton key={station.id} station={station} title={station.name} about={station.about} />
      ))}
    </ul>
  );
}

function Search() {
  const { socket } = useOffice();
  const [words, setWords] = useState("");
  const [{ list, isBusy, problem }, setAnswer] = useState<{ list: Station[] | null; isBusy: boolean; problem: string | null }>({ list: null, isBusy: false, problem: null });
  const search = async (event: Event) => {
    event.preventDefault();
    setAnswer({ list, isBusy: true, problem: null });
    try {
      setAnswer({ list: await socket.findStations(words.trim()), isBusy: false, problem: null });
    } catch (error) {
      setAnswer({ list: null, isBusy: false, problem: messageOf(error) });
    }
  };
  return (
    <>
      <h2>Find another station</h2>
      <form class="radio-search" onSubmit={search}>
        <input type="search" required maxLength={60} aria-label="A name or a kind of music" placeholder="A name or a kind of music" value={words} onInput={({ currentTarget }) => setWords(currentTarget.value)} />
        <button type="submit" disabled={isBusy || words.trim() === ""}>
          {isBusy ? "Searching…" : "Search"}
        </button>
      </form>
      <Problem text={problem} />
      {list && (list.length > 0 ? <Stations list={list} /> : <p class="empty">Nothing found. Try a shorter word, like "jazz" or "BBC".</p>)}
    </>
  );
}
