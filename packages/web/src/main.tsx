/** Puts the page together. Together with wiring/ the only code that knows every part. */
import { computed, effect, signal } from "@preact/signals";
import type { AgentId } from "@office/core";
import { render } from "preact";
import { Keyboard } from "./input/keyboard.ts";
import { Thumb, type Push } from "./input/thumb.ts";
import { OfficeSocket } from "./link/officeSocket.ts";
import { OfficeStore } from "./link/officeStore.ts";
import { marksFor } from "./shared/teamLook.ts";
import { ROOM_FOCUS, isSameFocus, type Focus, type Sheet } from "./simulation/focus.ts";
import { OfficeSimulation } from "./simulation/officeSimulation.ts";
import { App } from "./ui/app.tsx";
import { BoardScreen } from "./ui/board/boardScreen.tsx";
import { CardMoves } from "./ui/board/cardMoves.ts";
import { OfficeContext, type Office } from "./ui/office.ts";
import { OfficeView } from "./view/officeView.ts";
import { MissingModelError, OutdatedModelError } from "./view/shared/models.ts";
import { Dictaphone } from "./wiring/dictation.ts";
import { Promoter } from "./wiring/fight.ts";
import { Handiwork } from "./wiring/hands.ts";
import { MeetingRoom } from "./wiring/meeting.ts";
import { lookFromWhereYouDid } from "./wiring/distance.ts";
import { fillTheRoom } from "./wiring/people.ts";
import { listenWhereYouStand, showInTheRoom } from "./wiring/pictures.ts";
import { sayYouAreHere } from "./wiring/presence.ts";
import { CouchRadio } from "./wiring/radio.ts";
import { roundOf } from "./wiring/rounds.ts";
import { makeItHeard, wasMuted } from "./wiring/sounds.ts";
import { furnishTheRoom } from "./wiring/shop.ts";
import { nameTheTab, refreshAfterSleep } from "./wiring/tab.ts";
import { showTheTeams } from "./wiring/teams.ts";
import "./ui/styles/base.css";
import "./ui/styles/board.css";
import "./ui/styles/connect.css";
import "./ui/styles/fight.css";
import "./ui/styles/hud.css";
import "./ui/styles/meeting.css";
import "./ui/styles/panel.css";
import "./ui/styles/radio.css";
import "./ui/styles/shop.css";
import "./ui/styles/talk.css";
import "./ui/styles/timer.css";

const STANDING_STILL = { x: 0, z: 0 };
/** After a hiccup the room goes on from where it was instead of jumping ahead. */
const LONGEST_FRAME = 0.1;

const room = document.getElementById("office")!;
const screen = document.getElementById("screen")!;

async function openOffice(): Promise<void> {
  const store = new OfficeStore();
  const socket = new OfficeSocket({
    news: (news) => store.apply(news),
    connected: (connected) => (store.connected.value = connected),
  });
  const simulation = new OfficeSimulation();
  const view = await OfficeView.open(room, simulation);
  const hands = new Handiwork({ store, socket }, simulation);
  const meeting = new MeetingRoom({ store, socket }, simulation);
  const fights = new Promoter(store, simulation);

  const focus = signal<Focus>(ROOM_FOCUS);
  const withinReach = signal<Focus | null>(null);
  const notesOnTheWay = signal<AgentId[]>([]);
  const muted = signal(wasMuted());
  const push = signal<Push | null>(null);
  const dictation = new Dictaphone(socket);
  /** So the radio isn't written down along with you. */
  const isQuiet = computed(() => muted.value || dictation.phase.value !== "off");
  const radio = new CouchRadio(simulation, isQuiet);
  const office: Office = {
    store, socket, focus, withinReach, notesOnTheWay, muted, push, hands, meeting, radio, fights, dictation,
    marks: computed(() => marksFor(store.sources.value)),
    goToWhoNeedsYou: roundOf({ store, focus }),
    notice: hands.notice,
    cardMoves: new CardMoves(socket, focus),
    drafts: new Map(),
  };

  lookFromWhereYouDid(view);
  furnishTheRoom(office, simulation, view);
  fillTheRoom(office, simulation);
  showInTheRoom(office, fights, view);
  showTheTeams(office, view);
  listenWhereYouStand(office, view);
  nameTheTab(office);
  const roomSounds = makeItHeard(office, simulation, isQuiet, radio.hush);

  const keyboard = new Keyboard(keysFor(office));
  const thumb = new Thumb(view.canvas, { push: (now) => (push.value = now), zoom: (notches) => view.zoom(notches) });
  view.onPick((picked) => {
    if (!hands.atHand.value.holding) focus.value = picked;
  });
  effect(() => {
    const now = focus.value;
    if (now.on !== "room") hands.empty();
    simulation.attendTo(now);
  });

  for (const [element, screenOf] of [[screen, App], [view.boardElement, BoardScreen]] as const) {
    const Screen = screenOf;
    render(<OfficeContext.Provider value={office}><Screen /></OfficeContext.Provider>, element);
  }
  socket.connect();
  refreshAfterSleep(socket);
  sayYouAreHere(socket);

  let before = performance.now();
  const frame = (now: number) => {
    const seconds = Math.min((now - before) / 1000, LONGEST_FRAME);
    before = now;
    const steering = push.value ? thumb.steering() : keyboard.steering();
    simulation.update(seconds, focus.value.on === "room" ? steering : STANDING_STILL);
    const happenings = simulation.takeHappenings();
    hands.update(happenings);
    meeting.update(seconds);
    fights.update();
    radio.update();
    roomSounds.update(seconds, happenings);
    view.showHappenings(happenings);
    if (!isSameFocus(withinReach.value, simulation.withinReach())) withinReach.value = simulation.withinReach();
    const carried = simulation.notesOnTheWay();
    if (carried.join() !== notesOnTheWay.value.join()) notesOnTheWay.value = carried;
    view.render(seconds);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

/** The same list for people to read is in ui/help/helpScreen.tsx. */
function keysFor({ focus, withinReach, hands, muted, goToWhoNeedsYou }: Office): Record<string, () => void> {
  /** With both arms. */
  const isHolding = () => hands.atHand.value.holding !== null || hands.atHand.value.computer === "held";
  const isArmed = () => hands.atHand.value.isArmed;
  const isLoaded = () => hands.atHand.value.computer === "held";
  const putBack = () => (isLoaded() ? hands.putComputerBack() : hands.putDown());
  const inTheRoom = (act: () => void) => () => {
    if (focus.value.on === "room") act();
  };
  const sheet = (on: Sheet) => () => (focus.value = focus.value.on === on ? ROOM_FOCUS : { on });
  return {
    KeyE: () => {
      if (isHolding()) putBack();
      else focus.value = focus.value.on === "room" ? (withinReach.value ?? ROOM_FOCUS) : ROOM_FOCUS;
    },
    KeyG: inTheRoom(() => (isHolding() ? putBack() : hands.pickUp())),
    KeyR: inTheRoom(() => (isHolding() ? hands.turn() : hands.atHand.value.desk === "burning" ? hands.putOutFire() : hands.repair())),
    KeyF: inTheRoom(() => (isArmed() ? hands.fire() : isLoaded() ? hands.throwComputer() : hands.kick())),
    KeyP: inTheRoom(hands.draw),
    KeyC: inTheRoom(() => (isLoaded() ? hands.putComputerBack() : hands.grabComputer())),
    KeyB: inTheRoom(hands.lightDesk),
    KeyX: inTheRoom(hands.use),
    KeyN: goToWhoNeedsYou,
    KeyT: sheet("timer"),
    KeyL: sheet("radio"),
    KeyV: sheet("fight"),
    KeyO: sheet("shop"),
    KeyQ: sheet("note"),
    KeyH: sheet("help"),
    KeyM: () => (muted.value = !muted.value),
    Escape: () => {
      if (isLoaded()) hands.putComputerBack();
      else if (isHolding()) hands.letGo();
      else if (isArmed()) hands.draw();
      else focus.value = ROOM_FOCUS;
    },
  };
}

function whyItIsDark(error: unknown): string {
  const hasWebGL = document.createElement("canvas").getContext("webgl2") !== null;
  if (!hasWebGL) return "This browser can't draw the office. It needs WebGL 2, which may be turned off in its settings.";
  if (error instanceof MissingModelError) return "The people are missing. Put agent-office-people.zip in the project's folder, next to README.md, and start the office again.";
  if (error instanceof OutdatedModelError) return "These people are from an older version of the office. Ask whoever gave them to you for a new agent-office-people.zip, or build them: docs/ASSETS.md.";
  return "The office couldn't open. The browser's console has the details.";
}

openOffice().catch((error: unknown) => {
  console.error(error);
  render(<p class="notice">{whyItIsDark(error)}</p>, screen);
});
