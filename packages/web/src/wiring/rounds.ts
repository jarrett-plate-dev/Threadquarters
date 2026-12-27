import { effect, type Signal } from "@preact/signals";
import type { AgentId } from "@office/core";
import type { OfficeStore } from "../link/officeStore.ts";
import type { Focus } from "../simulation/focus.ts";

/** Takes you to whoever needs you, from one to the next. */
export function roundOf({ store, focus }: { store: OfficeStore; focus: Signal<Focus> }): () => void {
  let visitedLast: AgentId | null = null;
  effect(() => {
    if (focus.value.on === "talk") visitedLast = focus.value.leadId;
  });
  return () => {
    const waiting = store.needYou.value;
    // Somebody you have helped isn't in the list any more: then it starts again with who waits longest.
    const next = waiting[(waiting.findIndex((id) => id === visitedLast) + 1) % waiting.length];
    if (next !== undefined) focus.value = { on: "talk", leadId: next };
  };
}
