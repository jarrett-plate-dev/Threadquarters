import { needsYou } from "../../shared/teamNews.ts";
import { countWork, workInWords } from "../../shared/workWords.ts";
import { AwaySummary } from "../away/awaySummary.tsx";
import { FightCard } from "../fight/fightCard.tsx";
import { MeetingBadge } from "../meeting/meetingBadge.tsx";
import { useOffice } from "../office.ts";
import { NowPlaying } from "../radio/nowPlaying.tsx";
import { Coins } from "../shop/coins.tsx";
import { Prompts } from "./prompts.tsx";
import { ThumbButtons, ThumbStick } from "./thumbs.tsx";
import { TimerBadge } from "./timerBadge.tsx";
import { AsleepTeams, Trouble } from "./trouble.tsx";
import { Welcome } from "./welcome.tsx";

/** What you see while walking around. */
export function Hud() {
  return (
    <div class="hud">
      <Tally />
      <div class="hud-corner">
        <TimerBadge />
        <AwaySummary />
      </div>
      <div class="hud-top">
        <Trouble />
        <Welcome />
        <FightCard />
      </div>
      <Prompts />
      <ThumbStick />
      <ThumbButtons />
      <p class="hud-keys">
        <span class="with-keys">
          <kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> to walk, <kbd>E</kbd> to use, <kbd>F</kbd> to kick
        </span>
        <Help />
        <SoundSwitch />
      </p>
    </div>
  );
}

function Tally() {
  const { store, focus, goToWhoNeedsYou } = useOffice();
  const needYou = store.needYou.value.length;
  const filed = store.recommendations.value.length;
  return (
    <header class="hud-tally">
      <h1>Threadquarters</h1>
      <Working />
      {needYou > 0 && (
        <button type="button" class="is-urgent" title="Go to whoever waits longest" onClick={goToWhoNeedsYou}>
          {needsYou(needYou)} <kbd>N</kbd>
        </button>
      )}
      {filed > 0 && (
        <button type="button" onClick={() => (focus.value = { on: "cabinet" })}>
          {filed === 1 ? "1 recommendation" : `${filed} recommendations`}
        </button>
      )}
      <button type="button" title="Spend it in the shop" onClick={() => (focus.value = { on: "shop" })}>
        <Coins count={store.shop.value.coins} /> <kbd>O</kbd>
      </button>
      <MeetingBadge />
      <NowPlaying />
      <AsleepTeams />
    </header>
  );
}

/** How many, and at what. Whoever isn't counted there thinks or writes. */
function Working() {
  const { store } = useOffice();
  const agents = store.agents.value;
  const working = [...agents.values()].filter(({ state }) => state === "working").length;
  if (store.ready.value && store.sources.value.length === 0) return <p>Nobody works here yet</p>;
  if (working === 0) return <p>Nobody is working</p>;
  const kinds = workInWords(countWork(store.work.value, agents));
  return (
    <div>
      <p>{working} working</p>
      {kinds && <p class="hud-kinds">{kinds}</p>}
    </div>
  );
}

function Help() {
  const { focus } = useOffice();
  return (
    <button type="button" class="link" onClick={() => (focus.value = { on: "help" })}>
      <kbd>H</kbd> What else you can do
    </button>
  );
}

function SoundSwitch() {
  const { muted } = useOffice();
  return (
    <button type="button" class="link" onClick={() => (muted.value = !muted.value)}>
      <kbd>M</kbd> {muted.value ? "Turn the sound on" : "Turn the sound off"}
    </button>
  );
}
