import type { SourceStatus } from "@office/core";
import type { OfficeStore } from "../../link/officeStore.ts";
import { useOffice } from "../office.ts";

/** Something is wrong that you may want to do something about. */
export function Trouble() {
  const { store, focus, notice } = useOffice();
  if (notice.value) return <p class="hud-trouble">{notice.value}</p>;
  if (!store.connected.value) return <p class="hud-trouble">No connection to the office server. Trying again. What you see may be old.</p>;
  const teams = store.sources.value;
  const team = teams.find(({ needsConnecting }) => needsConnecting) ?? teams.find((team) => isAway(team) && isHere(store, team));
  if (!team) return null;
  return (
    <p class="hud-trouble">
      {whatIsWrong(team)}{" "}
      {team.needsConnecting && (
        <button type="button" class="link" onClick={() => (focus.value = { on: "connect", half: null })}>
          Connect it again
        </button>
      )}
    </p>
  );
}

/** Another computer may well be asleep. Then you only need to know why it is dark on that side. */
export function AsleepTeams() {
  const { store } = useOffice();
  return (
    <>
      {store.sources.value.filter((team) => isAway(team) && !team.needsConnecting && !isHere(store, team)).map(({ source, place, state }) => (
        <p key={source} class="hud-asleep">
          {state === "connecting" ? `Connecting to ${place}…` : `${place} can't be reached`}
        </p>
      ))}
    </>
  );
}

/** On the computer that the office itself runs on. */
const isHere = ({ connectGuide }: OfficeStore, { source }: SourceStatus): boolean => source === connectGuide.value?.here.source;

const isAway = ({ state }: SourceStatus): boolean => state !== "connected";

const whatIsWrong = ({ label, state, problem }: SourceStatus): string =>
  problem ?? (state === "connecting" ? `Connecting to ${label}…` : `${label} is not reachable.`);
