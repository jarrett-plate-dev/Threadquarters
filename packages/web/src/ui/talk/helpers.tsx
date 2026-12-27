import type { AgentId, DeskTalk, HelperTalk } from "@office/core";
import { describeActivity } from "../../shared/activityWords.ts";
import { STATE_COLORS, STATE_WORDS } from "../../shared/stateColors.ts";
import { useOffice } from "../office.ts";
import { Conversation } from "./conversation.tsx";

/** One line, so you know they are there. What they say is a step away, and never in between your own conversation. */
export function HelpersBar({ helpers, onOpen }: { helpers: readonly HelperTalk[]; onOpen: () => void }) {
  const { store } = useOffice();
  if (helpers.length === 0) return null;
  const atWork = helpers.filter(({ id }) => store.agents.value.has(id)).length;
  const gone = helpers.length - atWork;
  const words = [atWork > 0 && `${count(atWork)} at work`, gone > 0 && (atWork > 0 ? `${gone} done` : `${count(gone)}, all done`)].filter(Boolean).join(", ");
  return (
    <button type="button" class="helpers-bar" onClick={onOpen}>
      <span>{words}</span>
      <span class="link">See what they say</span>
    </button>
  );
}

const count = (helpers: number): string => `${helpers} helper${helpers === 1 ? "" : "s"}`;

/** Who helps at this desk, whoever came last on top. */
export function HelperList({ helpers, onPick }: { helpers: readonly HelperTalk[]; onPick: (id: AgentId) => void }) {
  const { store } = useOffice();
  return (
    <div class="panel-body card-rows helper-list">
      <ul>
        {helpers.toReversed().map(({ id, name, now }) => {
          const agent = store.agents.value.get(id);
          return (
            <li key={id}>
              <button type="button" class="card-row" onClick={() => onPick(id)}>
                <strong>{name}</strong>
                <span>
                  <i class="dot" style={{ background: STATE_COLORS[agent?.state ?? "idle"] }} />
                  {agent ? (now ? describeActivity(now) : STATE_WORDS[agent.state]) : "Done and gone"}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** What the lead and one helper say to each other. You listen in. */
export function HelperConversation({ talk, helper, leadName }: { talk: DeskTalk; helper: HelperTalk; leadName: string }) {
  const { leadId } = talk;
  const nameOf = (voice: string) => (voice === leadId ? leadName : voice === helper.id ? helper.name : voice === "you" ? "You" : "Office");
  return <Conversation key={helper.id} talk={helper} asker={leadId} answerer={helper.id} nameOf={nameOf} />;
}
