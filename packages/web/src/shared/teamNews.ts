import type { Agent, Card, SourceStatus } from "@office/core";

/** How it is going with a team, in the few words that fit over its door. */
export interface TeamNews {
  places: string;
  /** Leads who need you. */
  needYou: number;
  words: string;
}

/** Usually about one team. About more when they share a door. */
export function newsFrom(teams: readonly SourceStatus[], agents: Iterable<Agent>, cards: Iterable<Card>): TeamNews {
  const sources = new Set(teams.map(({ source }) => source));
  const needYou = [...cards].filter(({ source, column }) => sources.has(source) && column === "needs-you").length;
  const working = [...agents].filter(({ source, state }) => sources.has(source) && state === "working").length;
  const isAnybodyThere = teams.some(({ state }) => state === "connected");
  const words = isAnybodyThere
    ? [working === 0 ? "Nobody working" : `${working} working`, ...(needYou > 0 ? [needsYou(needYou)] : [])].join(" · ")
    : teams.some(({ state }) => state === "connecting") ? "Connecting…" : "Not reachable";
  return { places: teams.map(({ place }) => place).join(" & "), needYou, words };
}

export const needsYou = (count: number): string => (count === 1 ? "1 needs you" : `${count} need you`);
