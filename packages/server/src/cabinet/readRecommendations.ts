/**
 * Finds the recommendations and open decisions in what an agent wrote. It is a set of plain rules,
 * not a model, so it costs nothing and always gives the same answer. It can miss an unusual
 * wording; the rules came from reading some forty real replies.
 */

/** Everything listed under a heading like this counts. */
const HEADING =
  /\b(?:recommend\w*|suggest\w*|next steps?|follow[- ]?ups?|worth (?:doing|considering|adding)|improvements?|ideas|(?:to|you|owner) decide|decisions?|open questions?|questions? for you|what i(?:['’]d| would) (?:do|add|change)\w*)\b/i;

/** Anywhere else, the sentence itself has to say so. */
const SENTENCE = new RegExp(
  [
    "\\b(?:I|we)(?:['’]d| would)? (?:strongly |also )?(?:recommend|suggest|advise)\\b",
    "\\bmy recommendation\\b",
    "\\byou (?:may|might) want to\\b",
    "\\b(?:worth|consider) \\w+ing\\b",
    // Questions that ask you to choose.
    "\\b(?:should|shall|want|would you like)\\b[^.?!]*\\?",
  ].join("|"),
  "i",
);

const LONGEST = 600;
const SHORTEST = 12;

interface Block {
  kind: "heading" | "item" | "paragraph";
  text: string;
}

export function readRecommendations(markdown: string): string[] {
  const found: string[] = [];
  let inSection = false;
  let previous: Block["kind"] = "heading";
  for (const block of toBlocks(markdown)) {
    if (block.kind === "heading") inSection = HEADING.test(block.text);
    // A paragraph after a list is a closing remark, not one more item.
    else if (block.kind === "paragraph" && previous === "item") inSection = false;
    previous = block.kind;
    if (block.kind === "heading") continue;
    if ((inSection || SENTENCE.test(block.text)) && !isInstruction(block.text)) found.push(shorten(block.text));
  }
  return [...new Set(found)].filter((text) => text.length >= SHORTEST);
}

/** Command lists, checklists and the line that introduces a list are not advice. */
function isInstruction(text: string): boolean {
  const words = text.replace(/`[^`]*`/g, "");
  return text.startsWith("[ ]") || text.endsWith(":") || words.length < text.length / 2 || /^Run\b/.test(text);
}

function toBlocks(markdown: string): Block[] {
  const blocks: Block[] = [];
  let open: Block | null = null;
  const close = () => {
    if (open) blocks.push(open);
    open = null;
  };
  const withoutCode = markdown.replace(/^```[\s\S]*?^```/gm, "");

  for (const line of withoutCode.split("\n")) {
    const text = line.trim();
    const heading = /^#{1,6}\s+(.+)$/.exec(text) ?? /^\*\*([^*]+?):?\*\*:?$/.exec(text);
    const item = /^(?:[-*+]|\d+[.)])\s+(.+)$/.exec(text);
    // Tables hold results, and quotes hold text to paste somewhere else.
    if (text === "" || /^[|>]/.test(text) || /^[-*_]{3,}$/.test(text)) close();
    else if (heading) {
      close();
      blocks.push({ kind: "heading", text: heading[1]! });
    } else if (item) {
      close();
      open = { kind: "item", text: item[1]! };
    } else if (open) open.text += ` ${text}`;
    else open = { kind: "paragraph", text };
  }
  close();
  return blocks;
}

function shorten(text: string): string {
  const plain = text.replace(/\*\*(.+?)\*\*/g, "$1").replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").trim();
  return plain.length > LONGEST ? `${plain.slice(0, LONGEST - 1).trimEnd()}…` : plain;
}
