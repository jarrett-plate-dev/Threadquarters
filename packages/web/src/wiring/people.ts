import { effect } from "@preact/signals";
import type { Recommendation } from "@office/core";
import type { OfficeSimulation } from "../simulation/officeSimulation.ts";
import type { Office } from "../ui/office.ts";

/** Agents become people. Whoever was here before you came in is already at work. */
export function fillTheRoom({ store }: Office, simulation: OfficeSimulation): void {
  let isOpen = false;
  effect(() => {
    if (!store.ready.value) return;
    simulation.settle(store.sources.value.map(({ source, half, state }) => ({ source, half, isAwake: state === "connected" })));
    simulation.assign(store.work.value);
    simulation.sync(store.agents.value, { atOnce: !isOpen || document.hidden });
    isOpen = true;
  });
  let known: ReadonlySet<Recommendation["id"]> | null = null;
  effect(() => {
    if (!store.ready.value) return;
    const filed = store.recommendations.value;
    const authors = new Set(filed.filter(({ id }) => known !== null && !known.has(id)).map(({ agentId }) => agentId));
    known = new Set(filed.map(({ id }) => id));
    if (!document.hidden) for (const id of authors) simulation.bringToCabinet(id);
  });
}
