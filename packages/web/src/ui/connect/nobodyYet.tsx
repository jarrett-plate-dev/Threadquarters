import { useOffice } from "../office.ts";
import { whatToConnect } from "./whatToConnect.ts";

/** For screens that are about the agents, while there is no team at all. */
export function NobodyYet() {
  const { store } = useOffice();
  if (!store.ready.value || store.sources.value.length > 0) return null;
  return <p class="empty">Nobody works here yet. Connect {whatToConnect(store)} first, at a door or an empty desk.</p>;
}
