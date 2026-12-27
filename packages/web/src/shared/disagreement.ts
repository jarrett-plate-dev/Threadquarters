/** What two people disagree about, split into what each of them says. */
export type Sides = readonly [string, string];

const capital = (words: string): string => words.charAt(0).toUpperCase() + words.slice(1);

const OR = /\s+(?:or|vs\.?|versus)\s+/i;

/**
 * "Should we use tabs or spaces?" gives "Tabs" and "Spaces". Without an "or" in it one of them says
 * yes and the other no. Null when there is nothing to disagree about.
 */
export function sidesOf(question: string): Sides | null {
  const plain = question.trim().replace(/[?!.\s]+$/, "");
  if (plain === "") return null;
  const [before, after] = plain.split(OR, 2);
  if (!before || !after) return ["Yes", "No"];
  // The first one comes after the rest of the sentence, and is most likely as long as the second.
  const length = after.split(/\s+/).length;
  return [capital(before.split(/\s+/).slice(-length).join(" ")), capital(after)];
}
