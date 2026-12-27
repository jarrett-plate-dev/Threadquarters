import type { Card } from "@office/core";
import { STATE_COLORS, STATE_WORDS } from "../../shared/stateColors.ts";
import { useOffice } from "../office.ts";
import { TeamTag } from "./teamTag.tsx";
import { ago } from "./time.ts";

/** Somebody's work in one line of a list. Takes you to them. */
export function CardRow({ card }: { card: Card }) {
  const { store, focus } = useOffice();
  const { agentId, title, source, since } = card;
  if (agentId === null) return null;
  const state = store.agents.value.get(agentId)?.state ?? null;
  return (
    <li>
      <button type="button" class="card-row" onClick={() => (focus.value = { on: "talk", leadId: agentId })}>
        <strong>{title}</strong>
        <span>
          <TeamTag source={source} />
          {state && <i class="dot" style={{ background: STATE_COLORS[state] }} />}
          {state ? STATE_WORDS[state] : "Done and gone home"} · {ago(since)}
        </span>
      </button>
    </li>
  );
}
