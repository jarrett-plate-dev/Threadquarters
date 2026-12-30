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
        This is your office. To connect {whatToConnect(store)},{" "}
        <span class="with-keys">click on a door in the back wall or on an empty desk, or walk there and press E.</span>
        <span class="by-touch">tap on a door in the back wall or on an empty desk. Push with your thumb to walk, pinch to zoom.</span>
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
