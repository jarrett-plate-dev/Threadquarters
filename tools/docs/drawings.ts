import { drawFlow } from "./flow.ts";
import { FLOWS } from "./flows.ts";
import { overview } from "./overview.ts";
import { scripts } from "./scripts.ts";

/** File name in docs/diagrams -> the picture. */
export const drawings = (): Map<string, string> =>
  new Map([["overview.svg", overview()], ["scripts.svg", scripts()], ...FLOWS.map((flow) => [`${flow.file}.svg`, drawFlow(flow)] as const)]);
