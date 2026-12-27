import type { AgentId } from "@office/core";

/** To choose something for an agent by. The same for the same agent every time. */
export const numberOf = (id: AgentId): number => [...id].reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) % 9973, 7);
