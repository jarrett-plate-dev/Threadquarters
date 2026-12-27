import { effect, signal } from "@preact/signals";
import type { AgentId } from "@office/core";
import type { Focus } from "../simulation/focus.ts";
import type { Office } from "../ui/office.ts";
import { panelWidth } from "../ui/shared/panelWidth.ts";
import type { OfficeView } from "../view/officeView.ts";
import type { Promoter } from "./fight.ts";

/** Walking past a desk is not listening in. */
const LISTEN_AFTER_MS = 300;

/** What hangs on the walls, who has the word, and which way the camera looks. */
export function showInTheRoom({ store, focus, marks, meeting, radio, notesOnTheWay }: Office, fights: Promoter, view: OfficeView): void {
  effect(() => {
    const carried = notesOnTheWay.value;
    view.showCards(store.cards.value.filter(({ agentId }) => agentId === null || !carried.includes(agentId)), marks.value);
  });
  effect(() => view.showRecommendations(store.recommendations.value.length));
  effect(() => view.showTimer(store.timer.value.timer));
  effect(() => view.showSpeeches([meeting.speaking.value ?? [], fights.speeches.value].flat()));
  effect(() => view.showRadio(radio.reception.value === "playing"));
  effect(() => view.lookAt(focus.value));

  const fit = () => {
    const panel = panelWidth(innerWidth);
    document.documentElement.style.setProperty("--panel-width", `${panel}px`);
    view.resize(innerWidth, innerHeight, panel);
  };
  window.addEventListener("resize", fit);
  fit();
}

/** The server only follows conversations somebody listens to. */
export function listenWhereYouStand({ store, socket, focus, withinReach }: Office, view: OfficeView): void {
  const leadIdOf = (where: Focus | null) => (where?.on === "talk" ? where.leadId : null);
  const listeningTo = signal<AgentId | null>(null);
  let decided: ReturnType<typeof setTimeout> | undefined;
  effect(() => {
    const leadId = leadIdOf(focus.value) ?? (focus.value.on === "room" ? leadIdOf(withinReach.value) : null);
    clearTimeout(decided);
    decided = setTimeout(() => (listeningTo.value = leadId), LISTEN_AFTER_MS);
  });
  effect(() => socket.listen(listeningTo.value));
  effect(() => {
    const talk = store.talk.value;
    view.showTalk(talk && talk.leadId === listeningTo.value ? talk : null);
  });
}
