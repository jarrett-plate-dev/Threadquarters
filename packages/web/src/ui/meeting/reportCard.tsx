import type { Agent, AgentId, Aside, Report, Steps } from "@office/core";
import { describeActivity } from "../../shared/activityWords.ts";
import { hiccupInWords, leftInWords } from "../../shared/reportWords.ts";
import { STATE_COLORS, STATE_WORDS } from "../../shared/stateColors.ts";
import { useAction, useOffice } from "../office.ts";
import { Markdown } from "../shared/markdown.tsx";
import { TeamTag } from "../shared/teamTag.tsx";
import { ago, clock } from "../shared/time.ts";
import { useNow } from "../shared/useNow.ts";

/** Often enough for minutes. */
const LOOK_AT_CLOCK_MS = 10_000;

/** What one of them has to say. */
export function ReportCard({ agentId }: { agentId: AgentId }) {
  const { store, meeting, focus } = useOffice();
  const agent = store.agents.value.get(agentId);
  const aside = store.asides.value.find((one) => one.agentId === agentId) ?? null;
  const { run, isBusy, problem } = useAction();
  if (!agent) return null;
  const { report, problem: unread } = meeting.readings.value.get(agentId) ?? { report: null, problem: null };
  const isThinking = isBusy || (aside !== null && aside.text === null && aside.problem === null);
  return (
    <article class={`sheet report ${meeting.speaking.value?.agentId === agentId ? "is-speaking" : ""}`}>
      <header>
        <h2>{agent.name}</h2>
        <p>
          <TeamTag source={agent.source} />
          <i class="dot" style={{ background: STATE_COLORS[agent.state] }} />
          {[STATE_WORDS[agent.state], ago(agent.since), agent.project].filter(Boolean).join(" · ")}
        </p>
      </header>
      {report ? <Facts report={report} agent={agent} /> : <p class="empty">{unread ?? "Gathering their papers…"}</p>}
      <InTheirWords aside={aside} isThinking={isThinking} problem={problem} />
      <div class="sheet-buttons">
        <button type="button" onClick={() => (focus.value = { on: "talk", leadId: agentId })}>
          Talk to them
        </button>
        <button
          type="button"
          disabled={isThinking}
          title="They answer in their own words, next to their work. That costs as much as a short question."
          onClick={() => run({ do: "ask-aside", agentId })}
        >
          {aside?.text ? "Ask them again" : "Ask them"}
        </button>
      </div>
    </article>
  );
}

function Facts({ report, agent }: { report: Report; agent: Agent }) {
  const now = new Date(useNow(LOOK_AT_CLOCK_MS)).toISOString();
  const { steps, lastWords, hiccups } = report;
  return (
    <dl>
      <div>
        <dt>Where they're at</dt>
        <dd>
          {steps && <StepsDone {...steps} />}
          {lastWords ? <LastWords text={lastWords} /> : !steps && "They haven't said anything yet."}
        </dd>
      </div>
      <div>
        <dt>Working on now</dt>
        <dd>{nowInWords(report, agent)}</dd>
      </div>
      <div>
        <dt>How much is left</dt>
        <dd>{leftInWords(report, agent.state, now)}</dd>
      </div>
      <div>
        <dt>Hiccups</dt>
        <dd>
          {hiccups.length === 0 ? (
            "None"
          ) : (
            <ul>
              {hiccups.map((hiccup) => (
                <li key={hiccup.kind}>{hiccupInWords(hiccup)}</li>
              ))}
            </ul>
          )}
        </dd>
      </div>
    </dl>
  );
}

function StepsDone({ done, all }: Steps) {
  return (
    <p class="report-steps">
      <progress value={done} max={all} aria-hidden="true" /> {done} of {all} done
    </p>
  );
}

/** A few lines. The rest is in the conversation. */
function LastWords({ text }: { text: string }) {
  return (
    <div class="report-words">
      <Markdown text={text} />
    </div>
  );
}

function nowInWords({ now, task }: Report, { state }: Agent): string {
  if (state === "waiting") return "Waiting for your answer";
  if (state !== "working") return "Nothing";
  if (now) return describeActivity(now);
  return task ? task.split("\n", 1)[0]! : "Working";
}

function InTheirWords({ aside, isThinking, problem }: { aside: Aside | null; isThinking: boolean; problem: string | null }) {
  if (isThinking) return <p class="empty">Thinking about what to tell you…</p>;
  const trouble = aside?.problem ?? problem;
  if (trouble) return <p class="problem">{trouble}</p>;
  if (!aside?.text) return null;
  return (
    <blockquote class="report-answer">
      <Markdown text={aside.text} />
      <footer>In their own words, {clock(aside.askedAt)}</footer>
    </blockquote>
  );
}
