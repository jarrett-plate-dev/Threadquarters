import { useOffice } from "../office.ts";

/** Says what is on while you walk around. */
export function NowPlaying() {
  const { radio, focus } = useOffice();
  if (radio.reception.value !== "playing") return null;
  return (
    <button type="button" class="hud-radio" title="Change the station" onClick={() => (focus.value = { on: "radio" })}>
      <span aria-hidden="true">♪</span> {radio.station.value.name}
    </button>
  );
}
