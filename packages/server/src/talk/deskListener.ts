import { picturesInWords, type Activity, type Agent, type AgentId, type AgentTalk, type Conversation, type DeskTalk, type Utterance, type Voice } from "@office/core";
import type { Roster } from "../agents/roster.ts";
import { AtMostEvery } from "../shared/atMostEvery.ts";

const REPORT_EVERY_MS = 200;
const KEEP_OF_A_HELPER = 30;
/** The last ones. A lead that works for hours can have had a hundred. */
const KEEP_HELPERS = 24;

/** Listens in on one desk: the lead and whichever helpers are there, sorted into who talks to whom. */
export class DeskListener {
  readonly #roster: Roster;

  constructor(roster: Roster) {
    this.#roster = roster;
  }

  listen(leadId: AgentId, onTalk: (talk: DeskTalk) => void): () => void {
    const talks = new Map<AgentId, AgentTalk>();
    const following = new Map<AgentId, () => void>();
    const report = new AtMostEvery(REPORT_EVERY_MS, () => onTalk(weave(leadId, [...talks.values()], (id) => this.#roster.find(id))));
    const follow = (id: AgentId) => {
      if (following.has(id)) return;
      const stop = this.#roster.sourceOf(id)?.follow(id, (talk) => {
        talks.set(id, talk);
        report.ask();
      });
      if (stop) following.set(id, stop);
    };
    const isHere = (agent: Agent) => agent.id === leadId || agent.leadId === leadId;

    // Also when it has left already, so you can read back what was said.
    follow(leadId);
    for (const agent of this.#roster.inTheRoom()) if (isHere(agent)) follow(agent.id);
    const unsubscribe = [
      this.#roster.arrivedOrChanged.subscribe((agent) => {
        if (isHere(agent)) follow(agent.id);
      }),
      this.#roster.left.subscribe((id) => {
        following.get(id)?.();
        // What they said stays part of the conversation; what they were doing doesn't.
        if (!following.delete(id)) return;
        const talk = talks.get(id);
        if (talk) talks.set(id, { ...talk, now: null });
        report.ask();
      }),
    ];

    return () => {
      report.stop();
      for (const stop of [...unsubscribe, ...following.values()]) stop();
    };
  }
}

/** What belongs to one conversation. Words between two agents reach us from both ends, see `write`. */
class Notebook {
  now: Activity | null = null;
  readonly #said = new Map<string, Utterance>();

  /**
   * A lead's order is also its helper's first message. That is written down once. What you say is
   * kept as is, even "continue" five times over.
   */
  write(utterance: Utterance): void {
    const { id, from, to, text } = utterance;
    // Each end has its own address for a picture they show each other.
    const key = isAgent(from) && isAgent(to) ? `${from}>${to}:${picturesInWords(text).trim()}` : id;
    const earlier = this.#said.get(key);
    if (!earlier || utterance.at < earlier.at) this.#said.set(key, utterance);
  }

  read(): Conversation {
    return { utterances: [...this.#said.values()].sort((a, b) => a.at.localeCompare(b.at)), now: this.now };
  }
}

const isAgent = (voice: Voice): boolean => voice !== "you" && voice !== "office";

/**
 * Yours and the lead's words in one conversation, and one more for each helper. Another lead who
 * writes to this one is no helper: that is part of what goes on between the two of you.
 */
export function weave(leadId: AgentId, talks: AgentTalk[], find: (id: AgentId) => Pick<Agent, "name" | "leadId"> | undefined): DeskTalk {
  const yours = new Notebook();
  const helpers = new Map<AgentId, Notebook>();
  const notebookOf = (helper: AgentId): Notebook => {
    if (!helpers.has(helper)) helpers.set(helper, new Notebook());
    return helpers.get(helper)!;
  };
  /** Where something from the lead's own thread belongs. */
  const bookOf = ({ from, to }: Utterance): Notebook => {
    const helper = [from, to].find((voice) => isAgent(voice) && voice !== leadId && find(voice)?.leadId !== null);
    return helper === undefined ? yours : notebookOf(helper);
  };
  for (const { agentId, utterances, now } of talks) {
    const theirs = agentId === leadId ? yours : notebookOf(agentId);
    theirs.now = now;
    for (const utterance of utterances) (agentId === leadId ? bookOf(utterance) : theirs).write(utterance);
  }
  return {
    leadId,
    ...yours.read(),
    helpers: [...helpers].slice(-KEEP_HELPERS).map(([id, book]) => {
      const { utterances, now } = book.read();
      return { id, name: find(id)?.name ?? "Somebody who left", utterances: utterances.slice(-KEEP_OF_A_HELPER), now };
    }),
  };
}
