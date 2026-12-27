import { effect } from "@preact/signals";
import { HALVES } from "@office/core";
import { newsFrom } from "../shared/teamNews.ts";
import { whatToConnect } from "../ui/connect/whatToConnect.ts";
import type { Office } from "../ui/office.ts";
import type { OfficeView } from "../view/officeView.ts";

/** Each team gets its side of the room, and its own door with its name over it. The door of a side that nobody has yet lets you connect one. */
export function showTheTeams({ store, marks }: Office, view: OfficeView): void {
  effect(() => view.showTeams(marks.value));
  effect(() => {
    if (!store.ready.value) return;
    for (const half of HALVES) {
      const comingIn = store.sources.value.filter((team) => team.half === half);
      if (comingIn.length === 0) {
        view.showDoor(half, { title: "Locked", detail: `Connect ${whatToConnect(store)}`, isUrgent: false, opens: { on: "connect", half } });
        continue;
      }
      const { places, needYou, words } = newsFrom(comingIn, store.agents.value.values(), store.cards.value);
      view.showDoor(half, { title: places, detail: words, isUrgent: needYou > 0, opens: null });
    }
  });
}
