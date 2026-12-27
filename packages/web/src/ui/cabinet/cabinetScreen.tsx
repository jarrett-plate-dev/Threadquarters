import type { Recommendation, Verdict } from "@office/core";
import { useAction, useOffice } from "../office.ts";
import { Markdown } from "../shared/markdown.tsx";
import { Panel, Problem } from "../shared/panel.tsx";
import { TeamTag } from "../shared/teamTag.tsx";
import { ago } from "../shared/time.ts";

/** Everything agents recommended that you haven't decided on, one folder per agent. */
export function CabinetScreen() {
  const recommendations = useOffice().store.recommendations.value;
  const folders = Map.groupBy(recommendations, ({ agentId }) => agentId);
  return (
    <Panel title="Filing cabinet" about={<p>Recommendations and open decisions, taken from what agents wrote when they finished.</p>}>
      <div class="panel-body">
        {folders.size === 0 && <p class="empty">The cabinet is empty. When an agent recommends something, it is filed here.</p>}
        {[...folders].map(([agentId, folder]) => (
          <Folder key={agentId} folder={folder} />
        ))}
      </div>
    </Panel>
  );
}

function Folder({ folder }: { folder: Recommendation[] }) {
  const { agentId, agentName, source, project, at } = folder[0]!;
  const { focus } = useOffice();
  return (
    <section class="folder">
      <header>
        <h2>
          <button type="button" class="link" title="Read the conversation" onClick={() => (focus.value = { on: "talk", leadId: agentId })}>
            {agentName}
          </button>
        </h2>
        <p>
          <TeamTag source={source} />
          {[project, ago(at)].filter(Boolean).join(" · ")}
        </p>
      </header>
      <ul>
        {folder.map((recommendation) => (
          <Sheet key={recommendation.id} recommendation={recommendation} />
        ))}
      </ul>
    </section>
  );
}

const CHOICES: { verdict: Verdict; label: string; title: string }[] = [
  { verdict: "agent", label: "Go ahead", title: "Tell this agent to do it" },
  { verdict: "board", label: "Put on the board", title: "Keep it in the backlog" },
  { verdict: "dismissed", label: "Dismiss", title: "Take it out of the cabinet" },
];

function Sheet({ recommendation: { id, text } }: { recommendation: Recommendation }) {
  const { run, isBusy, problem } = useAction();
  return (
    <li class="sheet">
      <Markdown text={text} />
      <div class="sheet-buttons">
        {CHOICES.map(({ verdict, label, title }) => (
          <button
            key={verdict}
            type="button"
            title={title}
            class={verdict === "dismissed" ? "quiet" : ""}
            disabled={isBusy}
            onClick={() => run({ do: "review", recommendationId: id, verdict })}
          >
            {label}
          </button>
        ))}
      </div>
      <Problem text={problem} />
    </li>
  );
}
