import type { Utterance } from "@office/core";

/** What was said along the way, taken together, and in between what you want to read. `after` is the id of what came before it: that stays the same, whatever is added or dropped. */
export type Passage = { kind: "words"; utterance: Utterance } | { kind: "on-the-way"; after: string; utterances: Utterance[] };

export function passagesOf(utterances: readonly Utterance[]): Passage[] {
  const passages: Passage[] = [];
  for (const utterance of utterances) {
    const before = passages.at(-1);
    if (!utterance.isOnTheWay) passages.push({ kind: "words", utterance });
    else if (before?.kind === "on-the-way") before.utterances.push(utterance);
    else passages.push({ kind: "on-the-way", after: before?.utterance.id ?? "nothing", utterances: [utterance] });
  }
  return passages;
}
