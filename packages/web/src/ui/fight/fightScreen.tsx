import type { Agent, AgentId } from "@office/core";
import { useState } from "preact/hooks";
import { ROOM_FOCUS } from "../../simulation/focus.ts";
import { NobodyYet } from "../connect/nobodyYet.tsx";
import { useOffice } from "../office.ts";
import { Panel, Problem } from "../shared/panel.tsx";

const LONGEST_QUESTION = 80;
const DRAFT = "fight";
const CLASSICS = ["Tabs or spaces?", "Merge or rebase?", "Rewrite it or refactor it?", "Light mode or dark mode?", "Is a hot dog a sandwich?"];
const CORNERS = ["Red corner", "Blue corner"] as const;

/** The poster by the couch: who fights whom, and about what. */
export function FightScreen() {
  const { store, fights } = useOffice();
  const awake = new Set(store.sources.value.filter(({ state }) => state === "connected").map(({ source }) => source));
  const leads = [...store.agents.value.values()].filter(({ leadId, source }) => leadId === null && awake.has(source));
  const isOn = fights.bout.value?.isOn ?? false;
  return (
    <Panel title="Fight night" about={<p>Two of them settle it in the ring, and everybody comes to watch. The dice decide, and the real agents never hear about it.</p>}>
      <div class="panel-body fight">
        <NobodyYet />
        {isOn ? <p>There is a fight on right now. Close this to watch it.</p> : leads.length < 2 ? <p class="empty">It takes two to fight, and there aren't two agents here.</p> : <Matchmaking leads={leads} />}
      </div>
    </Panel>
  );
}

function Matchmaking({ leads }: { leads: Agent[] }) {
  const { fights, focus, drafts } = useOffice();
  const last = fights.bout.value?.boxers.map(({ agentId }) => agentId) ?? [];
  const isHere = (id: AgentId | undefined) => leads.some((lead) => lead.id === id);
  const [chosen, setChosen] = useState<[AgentId, AgentId]>(() => (isHere(last[0]) && isHere(last[1]) ? [last[0]!, last[1]!] : [leads[0]!.id, leads[1]!.id]));
  const [question, setQuestion] = useState(drafts.get(DRAFT) ?? "");
  const [problem, setProblem] = useState<string | null>(null);
  // Somebody may have gone home since you chose them.
  const [red, blue] = chosen.map((id, corner) => (isHere(id) ? id : leads.find((lead) => lead.id !== chosen[1 - corner])!.id)) as [AgentId, AgentId];

  const ask = (words: string) => {
    drafts.set(DRAFT, words);
    setQuestion(words);
  };
  const choose = (corner: 0 | 1, id: AgentId) => {
    const other = corner === 0 ? blue : red;
    // Nobody boxes against themselves, so then they change places.
    const [mine, theirs] = id === other ? [id, corner === 0 ? red : blue] : [id, other];
    setChosen(corner === 0 ? [mine, theirs] : [theirs, mine]);
  };
  const start = (event: Event) => {
    event.preventDefault();
    if (fights.start(red, blue, question)) focus.value = ROOM_FOCUS;
    else setProblem("One of them has just left. Choose somebody else.");
  };
  return (
    <form onSubmit={start}>
      <div class="fight-corners">
        <CornerSelect corner={0} chosen={red} leads={leads} onChoose={(id) => choose(0, id)} />
        <strong aria-hidden="true">VS</strong>
        <CornerSelect corner={1} chosen={blue} leads={leads} onChoose={(id) => choose(1, id)} />
      </div>
      <label class="fight-question">
        What don't they agree about?
        <input type="text" maxLength={LONGEST_QUESTION} placeholder="Tabs or spaces?" value={question} onInput={({ currentTarget }) => ask(currentTarget.value)} />
      </label>
      <div class="fight-classics">
        {CLASSICS.map((classic) => (
          <button key={classic} type="button" onClick={() => ask(classic)}>
            {classic}
          </button>
        ))}
      </div>
      <Problem text={problem} />
      <button type="submit" class="main fight-start">
        Ring the bell
      </button>
    </form>
  );
}

interface CornerParts {
  corner: 0 | 1;
  chosen: AgentId;
  leads: Agent[];
  onChoose: (id: AgentId) => void;
}

function CornerSelect({ corner, chosen, leads, onChoose }: CornerParts) {
  const { marks } = useOffice();
  const { project, source } = leads.find(({ id }) => id === chosen)!;
  const about = [project, marks.value.get(source)?.place].filter(Boolean).join(" · ");
  return (
    <label class={`fight-corner ${corner === 0 ? "is-red" : "is-blue"}`}>
      {CORNERS[corner]}
      <select value={chosen} onChange={({ currentTarget }) => onChoose(currentTarget.value)}>
        {leads.map(({ id, name }) => (
          <option key={id} value={id}>
            {name}
          </option>
        ))}
      </select>
      <span>{about}</span>
    </label>
  );
}
