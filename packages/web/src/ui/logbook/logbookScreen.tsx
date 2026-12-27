import type { AgentId, LogEntry } from "@office/core";
import { useEffect, useState } from "preact/hooks";
import { messageOf, useOffice } from "../office.ts";
import { Panel, Problem } from "../shared/panel.tsx";
import { TeamTag } from "../shared/teamTag.tsx";
import { clock, day } from "../shared/time.ts";

const LATE_MS = 60_000;

/** The audit log: who did what and when. New lines come in at the top while you read. */
export function LogbookScreen() {
  const { store } = useOffice();
  const [agentId, setAgentId] = useState<AgentId | null>(null);
  const { older, hasOlder, readOlder, problem } = useOlderPages(agentId);

  const recent = store.log.value.filter((entry) => agentId === null || entry.agentId === agentId);
  const entries = [...new Map([...recent, ...older].map((entry) => [entry.seq, entry])).values()].sort((a, b) => b.seq - a.seq);
  const days = Map.groupBy(entries, ({ recordedAt }) => day(recordedAt));

  return (
    <Panel title="Logbook" about={<p>Every change and everything you did, newest first. Lines are never changed or removed.</p>}>
      <label class="log-filter">
        Show
        <select value={agentId ?? ""} onChange={({ currentTarget }) => setAgentId(currentTarget.value || null)}>
          <option value="">everybody</option>
          {namesIn(store.log.value).map(([id, name]) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
      </label>
      <div class="panel-body">
        {[...days].map(([title, lines]) => (
          <section key={title} class="log-day">
            <h2>{title}</h2>
            <ol>
              {lines.map((entry) => (
                <Line key={entry.seq} entry={entry} />
              ))}
            </ol>
          </section>
        ))}
        <Problem text={problem} />
        {hasOlder && (
          <button type="button" onClick={() => readOlder(entries.at(-1)?.seq ?? null)}>
            Show older lines
          </button>
        )}
      </div>
    </Panel>
  );
}

function Line({ entry: { at, recordedAt, who, source, agentName, text } }: { entry: LogEntry }) {
  const isLate = Date.parse(recordedAt) - Date.parse(at) > LATE_MS;
  return (
    <li class={`log-line by-${who}`}>
      <time dateTime={recordedAt}>{clock(recordedAt)}</time>
      <p>
        <TeamTag source={source} />
        {who === "you" && <strong>You </strong>}
        {agentName && <strong>{who === "you" ? `(${agentName}) ` : `${agentName} `}</strong>}
        {text}
        {isLate && <small> It happened {new Date(at).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}, while the office wasn't looking.</small>}
      </p>
    </li>
  );
}

/** What the server still has from before the lines the page already knows. */
function useOlderPages(agentId: AgentId | null) {
  const { socket } = useOffice();
  const [older, setOlder] = useState<LogEntry[]>([]);
  const [hasOlder, setHasOlder] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const read = async (before: number | null, earlier: LogEntry[]) => {
    try {
      const page = await socket.readLog(before, agentId);
      setOlder([...earlier, ...page.entries]);
      setHasOlder(page.hasOlder);
      setProblem(null);
    } catch (error) {
      setProblem(messageOf(error));
    }
  };
  useEffect(() => {
    setOlder([]);
    void read(null, []);
  }, [agentId]);
  return { older, hasOlder, problem, readOlder: (before: number | null) => read(before, older) };
}

/** Everybody mentioned, by their latest name. */
function namesIn(entries: LogEntry[]): [AgentId, string][] {
  const names = new Map<AgentId, string>();
  for (const { agentId, agentName } of entries) if (agentId && agentName && !names.has(agentId)) names.set(agentId, agentName);
  return [...names].sort((a, b) => a[1].localeCompare(b[1]));
}
