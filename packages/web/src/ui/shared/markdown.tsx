import { PICTURES_PATH } from "@office/core";
import type { ComponentChildren, JSX } from "preact";
import { Picture } from "./picture.tsx";

/**
 * The part of Markdown that agents use. It builds elements and never raw HTML, so nothing an
 * agent writes can run in this page.
 */
export function Markdown({ text }: { text: string }) {
  return (
    <div class="markdown">
      {toBlocks(text).map((block, index) => (
        <Block key={index} {...block} />
      ))}
    </div>
  );
}

type BlockKind = "code" | "table" | "heading" | "list" | "steps" | "quote" | "paragraph";

export interface BlockContent {
  kind: BlockKind;
  lines: string[];
  /** The number of the first step. A list with empty lines in it is one block for each step. */
  start?: number;
}

const LINE_RULES: [BlockKind, RegExp][] = [
  ["table", /^\s*(\|.*)$/],
  ["heading", /^\s*#{1,6}\s+(.*)$/],
  ["list", /^\s*[-*+]\s+(.*)$/],
  ["steps", /^\s*\d+[.)]\s+(.*)$/],
  ["quote", /^\s*>\s?(.*)$/],
];

export function toBlocks(text: string): BlockContent[] {
  const blocks: BlockContent[] = [];
  let open: BlockContent | null = null;
  let isCode = false;
  for (const line of text.split("\n")) {
    if (/^\s*```/.test(line)) {
      isCode = !isCode;
      open = isCode ? { kind: "code", lines: [] } : null;
      if (open) blocks.push(open);
      continue;
    }
    if (isCode) {
      open!.lines.push(line);
      continue;
    }
    if (line.trim() === "") {
      open = null;
      continue;
    }
    const [kind, content] = readLine(line);
    // A line without a sign of its own continues the item above it.
    if (kind === "paragraph" && open && (open.kind === "list" || open.kind === "steps")) open.lines[open.lines.length - 1] += ` ${content}`;
    else if (open?.kind === kind && kind !== "heading") open.lines.push(content);
    else blocks.push((open = kind === "steps" ? { kind, lines: [content], start: Number.parseInt(line, 10) } : { kind, lines: [content] }));
  }
  return blocks;
}

function readLine(line: string): [BlockKind, string] {
  for (const [kind, rule] of LINE_RULES) {
    const match = rule.exec(line);
    if (match) return [kind, match[1]!];
  }
  return ["paragraph", line.trim()];
}

function Block({ kind, lines, start }: BlockContent): JSX.Element {
  const items = () => lines.map((line, index) => <li key={index}>{inline(line)}</li>);
  switch (kind) {
    case "code":
    case "table":
      return <pre>{lines.join("\n")}</pre>;
    case "heading":
      return <h3>{inline(lines[0]!)}</h3>;
    case "list":
      return <ul>{items()}</ul>;
    case "steps":
      return <ol start={start}>{items()}</ol>;
    case "quote":
      return <blockquote>{inline(lines.join(" "))}</blockquote>;
    case "paragraph":
      return <p>{inline(lines.join(" "))}</p>;
  }
}

const INLINE = /`([^`]+)`|\*\*(.+?)\*\*|!\[([^\]]*)\]\(((?:[^()]|\([^()]*\))+)\)|\[([^\]]+)\]\(([^)\s]+)\)/g;

function inline(text: string): ComponentChildren[] {
  const parts: ComponentChildren[] = [];
  let end = 0;
  for (const match of text.matchAll(INLINE)) {
    const [whole, code, bold, pictureName, picture, label, address] = match;
    parts.push(text.slice(end, match.index));
    end = match.index + whole.length;
    if (code !== undefined) parts.push(<code>{code}</code>);
    else if (bold !== undefined) parts.push(<strong>{inline(bold)}</strong>);
    else if (picture !== undefined) parts.push(show(pictureName!, picture));
    else if (address && isOnTheWeb(address)) parts.push(<LinkTo address={address}>{label}</LinkTo>);
    // Agents link files by path, which a web page can't open.
    else parts.push(<span title={address}>{label}</span>);
  }
  parts.push(text.slice(end));
  return parts;
}

const isOnTheWeb = (address: string): boolean => /^https?:\/\//.test(address);

const LinkTo = ({ address, children }: { address: string; children: ComponentChildren }) => (
  <a href={address} target="_blank" rel="noreferrer">
    {children}
  </a>
);

/** Only the office's own pictures load by themselves. One on the web would tell its owner that you are looking. */
function show(name: string, address: string): JSX.Element {
  const words = name || address.split(/[\\/]/).at(-1)!;
  if (address.startsWith(PICTURES_PATH)) return <Picture address={address} name={name || "Picture"} />;
  if (isOnTheWeb(address)) return <LinkTo address={address}>{words}</LinkTo>;
  return (
    <span class="picture-name" title={address}>
      {words} (a picture on its computer)
    </span>
  );
}
