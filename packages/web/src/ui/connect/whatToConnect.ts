import type { OfficeStore } from "../../link/officeStore.ts";

/** "Connect …": first the tool itself, and after that one more computer that has it. */
export function whatToConnect({ sources, connectGuide }: OfficeStore): string {
  const teams = sources.value;
  const guide = connectGuide.value;
  if (teams.length === 0) return guide?.tool ?? "";
  return teams.some(({ source }) => source === guide?.here.source) ? "another computer" : "this computer or another";
}
