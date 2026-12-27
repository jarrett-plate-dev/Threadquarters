import { whatToConnect } from "../connect/whatToConnect.ts";
import { useOffice } from "../office.ts";

/** What to do next while nobody works here. */
export function Welcome() {
  const { store } = useOffice();
  const teams = store.sources.value;
  if (!store.ready.value) return null;
  if (teams.length === 0) {
    return (
      <p class="hud-welcome">
        This is your office. Walk up to an empty desk, or to a door at either end of the back wall, to connect {whatToConnect(store)}.{" "}
        <span class="with-keys">The mouse wheel zooms out.</span>
        <span class="by-touch">Push with your thumb to walk, pinch to zoom.</span>
      </p>
    );
  }
  if (store.agents.value.size > 0 || teams.some(({ state }) => state !== "connected")) return null;
  return (
    <p class="hud-welcome">
      Nobody has anything to do. Put a note on the whiteboard to start an agent<span class="with-keys">, or press Q</span>.
    </p>
  );
}
