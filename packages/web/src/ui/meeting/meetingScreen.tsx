import type { SourceStatus } from "@office/core";
import { NobodyYet } from "../connect/nobodyYet.tsx";
import { useOffice } from "../office.ts";
import { Panel } from "../shared/panel.tsx";
import { ReportCard } from "./reportCard.tsx";

/** At the head of the table: who you call, and what they have to say. */
export function MeetingScreen() {
  const { meeting } = useOffice();
  const people = meeting.people.value;
  const isOn = people.length > 0;
  return (
    <Panel title="Meeting" about={<p>{isOn ? `${people.length} at the table. Their work goes on.` : "Call them to the table to hear how it is going. Nobody's work is interrupted."}</p>}>
      <WhoToCall />
      {isOn && (
        <div class="panel-body meeting">
          {people.map((id) => (
            <ReportCard key={id} agentId={id} />
          ))}
        </div>
      )}
    </Panel>
  );
}

function WhoToCall() {
  const { store, meeting } = useOffice();
  const teams = store.sources.value;
  const isAwake = ({ state }: SourceStatus) => state === "connected";
  const leads = [...store.agents.value.values()].filter(({ leadId, source }) => leadId === null && teams.some((team) => team.source === source && isAwake(team)));
  const choices = [
    { source: null, name: "Everybody", count: leads.length },
    ...(teams.length > 1 ? teams.map(({ source, place }) => ({ source, name: place, count: leads.filter((lead) => lead.source === source).length })) : []),
  ];
  const isOn = meeting.people.value.length > 0;
  return (
    <div class="meeting-call">
      {choices.map(({ source, name, count }) => (
        <button key={name} type="button" class={!isOn && source === null ? "main" : ""} disabled={count === 0} onClick={() => meeting.call(source)}>
          {name} ({count})
        </button>
      ))}
      {isOn && (
        <div class="meeting-on">
          <AskEverybody />
          <button type="button" onClick={meeting.end}>
            End the meeting
          </button>
        </div>
      )}
      {teams.filter((team) => !isAwake(team)).map(({ source, place }) => (
        <p key={source} class="empty">
          {place} can't be reached, so nobody from there can come.
        </p>
      ))}
      <NobodyYet />
      {leads.length === 0 && teams.some(isAwake) && <p class="empty">Nobody is here to call. Put a note on the board to start somebody.</p>}
    </div>
  );
}

function AskEverybody() {
  const { socket, store, meeting } = useOffice();
  const isThinking = (id: string) => store.asides.value.some(({ agentId, text, problem }) => agentId === id && text === null && problem === null);
  const free = meeting.people.value.filter((id) => !isThinking(id));
  // What goes wrong shows on their cards.
  const ask = () => free.forEach((agentId) => void socket.act({ do: "ask-aside", agentId }).catch(() => {}));
  return (
    <button type="button" disabled={free.length === 0} title="Everybody answers in their own words. That costs as much as one short question to each of them." onClick={ask}>
      Ask them all
    </button>
  );
}
