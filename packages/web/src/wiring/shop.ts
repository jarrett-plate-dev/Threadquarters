import { effect } from "@preact/signals";
import { countWork } from "../shared/workWords.ts";
import type { OfficeSimulation } from "../simulation/officeSimulation.ts";
import type { Office } from "../ui/office.ts";
import type { OfficeView } from "../view/officeView.ts";

/** What you bought is there, what comes in is seen, and the floor says how many are at what. */
export function furnishTheRoom({ store }: Office, simulation: OfficeSimulation, view: OfficeView): void {
  effect(() => {
    if (store.ready.value) simulation.stock(store.shop.value);
  });
  effect(() => view.showLook(store.shop.value.look));
  effect(() => {
    // Or it would all come down at once when you look again.
    if (store.lastPay.value && !document.hidden) simulation.pay(store.lastPay.value);
  });
  effect(() => view.showWork(store.work.value, countWork(store.work.value, store.agents.value)));
}
