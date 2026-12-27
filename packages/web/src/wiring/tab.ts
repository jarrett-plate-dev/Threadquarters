import { effect } from "@preact/signals";
import type { OfficeSocket } from "../link/officeSocket.ts";
import { tabTitle } from "../shared/tabTitle.ts";
import type { Office } from "../ui/office.ts";

/** Away for longer than this, and a phone may have cut the line without saying so. */
const LINE_MAY_BE_DEAD_AFTER_MS = 15_000;
const TITLE_EVERY_MS = 5000;

export function nameTheTab({ store }: Office): void {
  const name = () => {
    const needYou = store.cards.value.filter(({ column }) => column === "needs-you").length;
    document.title = tabTitle({ needYou, timer: store.timer.value.timer });
  };
  effect(name);
  setInterval(name, TITLE_EVERY_MS);
}

export function refreshAfterSleep(socket: OfficeSocket): void {
  let leftAt = 0;
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) leftAt = Date.now();
    else if (Date.now() - leftAt > LINE_MAY_BE_DEAD_AFTER_MS) socket.refresh();
  });
}
