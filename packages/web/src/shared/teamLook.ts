import type { Half, SourceStatus } from "@office/core";

/** None of them looks like one of STATE_COLORS. A half keeps its colour, whichever team was connected first. */
const COLORS: Record<Half, string> = { left: "#3fb5a3", right: "#a684e0" };
/** For those who share a half that has its colour already. */
const MORE_COLORS = ["#d9b54a", "#de7fa9"];

/** How you recognise a team: on its carpet, its notes and its people's name tags. */
export interface TeamMark {
  /** "Mac". */
  place: string;
  half: Half;
  color: string;
}

/** By source. Empty while there is only one team, because then it goes without saying. */
export type TeamMarks = ReadonlyMap<string, TeamMark>;

export function marksFor(teams: readonly SourceStatus[]): TeamMarks {
  if (teams.length < 2) return new Map();
  const isGuest = (team: SourceStatus) => teams.find(({ half }) => half === team.half) !== team;
  const guests = teams.filter(isGuest);
  const colorOf = (team: SourceStatus) => (isGuest(team) ? MORE_COLORS[guests.indexOf(team) % MORE_COLORS.length]! : COLORS[team.half]);
  return new Map(teams.map((team) => [team.source, { place: team.place, half: team.half, color: colorOf(team) }]));
}
