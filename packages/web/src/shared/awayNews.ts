import type { Agent, AgentId, Away, Card, Recommendation } from "@office/core";

/** What came of everybody's work while you weren't looking. Each one is in one list only. */
export interface AwayNews {
  /** With a question. */
  waiting: Card[];
  failed: Card[];
  finished: Card[];
  /** Began and are still at it. */
  started: Card[];
  recommendations: number;
}

/**
 * Goes by how things are now, not by everything that happened. Somebody who failed and then made
 * it has finished, and whoever you have answered since is off the list.
 */
export function whileYouWereAway(
  { from, until }: Away,
  cards: readonly Card[],
  agents: ReadonlyMap<AgentId, Agent>,
  recommendations: readonly Recommendation[],
): AwayNews {
  const isInBetween = (at: string) => at >= from && at <= until;
  const news = cards.filter(({ kind, since }) => kind === "agent" && isInBetween(since));
  const isDone = ({ column, flag }: Card) => flag === "review" || column === "today" || column === "week";
  return {
    waiting: news.filter(({ flag }) => flag === "question"),
    failed: news.filter(({ flag }) => flag === "failed" || flag === "stopped"),
    finished: news.filter(isDone),
    started: news.filter(({ column, agentId }) => column === "in-progress" && isInBetween(agents.get(agentId ?? "")?.createdAt ?? "")),
    recommendations: recommendations.filter(({ at }) => isInBetween(at)).length,
  };
}

export const isNothingNew = ({ waiting, failed, finished, started, recommendations }: AwayNews): boolean =>
  waiting.length + failed.length + finished.length + started.length + recommendations === 0;
