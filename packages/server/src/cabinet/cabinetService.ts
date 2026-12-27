import { isBusy, type Agent, type Recommendation, type Verdict } from "@office/core";
import { createHash } from "node:crypto";
import type { Roster } from "../agents/roster.ts";
import type { OfficeLog } from "../log/officeLog.ts";
import { Topic } from "../shared/topic.ts";
import { readRecommendations } from "./readRecommendations.ts";
import type { RecommendationStore } from "./recommendationStore.ts";

const LOOK_BACK_MS = 7 * 24 * 60 * 60 * 1000;

/** The filing cabinet: reads each agent's last words when its turn ends and files what it recommends. */
export class CabinetService {
  readonly changed = new Topic<Recommendation[]>();
  readonly #roster: Roster;
  readonly #store: RecommendationStore;
  readonly #log: OfficeLog;
  /** One reply at a time: a long thread is about a megabyte to fetch. */
  #queue: Promise<void> = Promise.resolve();

  constructor(roster: Roster, store: RecommendationStore, log: OfficeLog) {
    this.#roster = roster;
    this.#store = store;
    this.#log = log;
  }

  start(): void {
    this.#roster.updated.subscribe(({ before, after }) => {
      if (!hasJustSpoken(before, after)) return;
      this.#queue = this.#queue
        .then(() => this.#fileFrom(after))
        .catch((error: unknown) => console.error(`Could not read the last reply of "${after.name}":`, error));
    });
  }

  open(): Recommendation[] {
    return this.#store.open();
  }

  find(id: string): Recommendation {
    const found = this.open().find((recommendation) => recommendation.id === id);
    if (!found) throw new Error("That recommendation was already dealt with.");
    return found;
  }

  close(id: string, verdict: Verdict): void {
    this.#store.setVerdict(id, verdict);
    this.changed.publish(this.open());
  }

  async #fileFrom(agent: Agent): Promise<void> {
    const reply = await this.#roster.sourceOf(agent.id)?.finalReply(agent.id);
    if (!reply) return;
    const filed = readRecommendations(reply.text).filter((text) =>
      this.#store.add({
        id: idOf(agent, text),
        text,
        source: agent.source,
        agentId: agent.id,
        agentName: agent.name,
        projectId: agent.projectId,
        project: agent.project,
        at: reply.at,
        verdict: null,
      }),
    );
    if (filed.length === 0) return;
    this.#log.writeOffice(`left ${filed.length} recommendation${filed.length === 1 ? "" : "s"} in the filing cabinet`, agent);
    this.changed.publish(this.open());
  }
}

/** On the very first look at an agent, only a recent lead counts, so the cabinet doesn't open on old news. */
function hasJustSpoken(before: Agent | undefined, after: Agent): boolean {
  // A question is already on the board, and answering it settles it.
  if (isBusy(after)) return false;
  if (before) return isBusy(before);
  return after.leadId === null && !after.hidden && Date.now() - Date.parse(after.since) < LOOK_BACK_MS;
}

/** The same advice from the same family is one recommendation, however often it is repeated. */
function idOf(agent: Agent, text: string): string {
  const words = text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  return createHash("sha256").update(`${agent.leadId ?? agent.id}\n${words}`).digest("hex").slice(0, 24);
}
