import type { AgentId, Destination, Voice } from "@office/core";
import { useState } from "preact/hooks";
import { STATE_COLORS, STATE_WORDS } from "../../shared/stateColors.ts";
import { needsYou } from "../../shared/teamNews.ts";
import { BackToMeeting } from "../meeting/meetingBadge.tsx";
import { useAction, useOffice } from "../office.ts";
import { Panel, Problem } from "../shared/panel.tsx";
import { TeamTag } from "../shared/teamTag.tsx";
import { ago } from "../shared/time.ts";
import { Conversation } from "./conversation.tsx";
import { HelperConversation, HelperList, HelpersBar } from "./helpers.tsx";
import { MessageBox } from "./messageBox.tsx";

/** Your own conversation, everybody who helps at this desk, or one of them. */
type Listening = "lead" | "helpers" | { to: AgentId };

/** Standing at somebody's desk: what the two of you say, live. What the helpers say is behind a button. */
export function TalkScreen({ leadId }: { leadId: AgentId }) {
  const { store, meeting } = useOffice();
  const lead = store.agents.value.get(leadId);
  const card = store.cards.value.find(({ agentId }) => agentId === leadId);
  const talk = store.talk.value?.leadId === leadId ? store.talk.value : null;
  const [listening, setListening] = useState<Listening>("lead");
  const name = lead?.name ?? card?.title ?? "Somebody who left";
  const helpers = talk?.helpers ?? [];
  /** Another lead can write to this one too. */
  const nameOf = (voice: Voice) => (voice === "you" ? "You" : voice === leadId ? name : voice === "office" ? "Office" : (store.agents.value.get(voice)?.name ?? "Another agent"));
  const helper = typeof listening === "object" ? helpers.find(({ id }) => id === listening.to) : undefined;

  const about = lead ? (
    <p class="talk-about">
      <TeamTag source={lead.source} />
      <i class="dot" style={{ background: STATE_COLORS[lead.state] }} />
      {[STATE_WORDS[lead.state], ago(lead.since), lead.project, lead.model].filter(Boolean).join(" · ")}
    </p>
  ) : (
    <p>Not in the office any more. A message brings them back.</p>
  );
  if (talk && listening !== "lead") {
    const isOnlyOne = helpers.length === 1;
    const goBack = () => setListening(helper && !isOnlyOne ? "helpers" : "lead");
    return (
      <Panel title={helper?.name ?? `Helpers of ${name}`} about={<p>{helper ? `Helps ${name}. They only listen to their lead.` : "What they and their lead say to each other."}</p>} buttons={<button type="button" onClick={goBack}>Back</button>}>
        {helper ? <HelperConversation talk={talk} helper={helper} leadName={name} /> : <HelperList helpers={helpers} onPick={(to) => setListening({ to })} />}
      </Panel>
    );
  }
  return (
    <Panel title={name} about={about} buttons={meeting.people.value.includes(leadId) ? <BackToMeeting /> : <Next leadId={leadId} />}>
      {lead && lead.state !== "working" && <Verdict cardId={`agent:${leadId}`} url={lead.url} />}
      <Conversation talk={talk} asker="you" answerer={leadId} nameOf={nameOf} />
      <HelpersBar helpers={helpers} onOpen={() => setListening(helpers.length === 1 ? { to: helpers[0]!.id } : "helpers")} />
      <MessageBox leadId={leadId} leadName={name} />
    </Panel>
  );
}

/** So you can help them all in one round. */
function Next({ leadId }: { leadId: AgentId }) {
  const { store, goToWhoNeedsYou } = useOffice();
  const others = store.needYou.value.filter((id) => id !== leadId).length;
  if (others === 0) return null;
  return (
    <button type="button" title={`${needsYou(others)} besides this one`} onClick={goToWhoNeedsYou}>
      Next ({others})
    </button>
  );
}

/** For work that has stopped: is it done? */
function Verdict({ cardId, url }: { cardId: string; url: string | null }) {
  const { run, isBusy, problem } = useAction();
  const moveTo = (to: Destination) => run({ do: "move-card", cardId, to });
  return (
    <div class="talk-verdict">
      <button type="button" class="main" disabled={isBusy} onClick={() => moveTo("today")}>
        Approve the work
      </button>
      <button type="button" disabled={isBusy} onClick={() => moveTo("archive")}>
        Archive
      </button>
      {url && (
        <a href={url} target="_blank" rel="noreferrer">
          Open in its own app
        </a>
      )}
      <Problem text={problem} />
    </div>
  );
}
