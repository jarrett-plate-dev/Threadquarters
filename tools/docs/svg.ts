/** The few shapes the drawings are made of. */

/** Every layer has one colour, in every drawing. */
export type Layer = "outside" | "adapter" | "service" | "line" | "life" | "screen" | "you" | "shared";

export const WIDTH = 760;
/** News is what happens, orders are what you do. */
export type Way = "news" | "orders";

const SANS = `"Barlow", "Segoe UI", system-ui, sans-serif`;
const MONO = `"JetBrains Mono", "Cascadia Code", Consolas, monospace`;

const STYLE = `
.office { --ink: #1f2126; --dim: #5d626b; --rule: #cfd2d8; --paper: #fbfaf6; --card: #ffffff;
  --outside: #6d737d; --adapter: #a86a0c; --service: #2563a8; --line: #6b4bb8; --life: #24804a; --screen: #bf4f1a; --you: #b0392f; --shared: #4f5560; --news: #2563a8; --orders: #c4501a;
  font-family: ${SANS}; }
@media (prefers-color-scheme: dark) { .office { --ink: #ececea; --dim: #a5a9b1; --rule: #43474f; --paper: #17191d; --card: #212429;
  --outside: #9aa0aa; --adapter: #e0a23a; --service: #6cabea; --line: #ab90ee; --life: #5fc487; --screen: #f08a52; --you: #ee7a6e; --shared: #b3b8c2; --news: #6cabea; --orders: #f08a52; } }
.office text { fill: var(--ink); }
.office .dim { fill: var(--dim); }
.office .mono { font-family: ${MONO}; }
.office .paper { fill: var(--paper); }
.office .card { fill: var(--card); stroke: var(--rule); }
.office .frame { fill: none; stroke: var(--rule); stroke-dasharray: 5 4; }
.office .rule { stroke: var(--rule); fill: none; }
${(["outside", "adapter", "service", "line", "life", "screen", "you", "shared"] as Layer[]).map((layer) => `.office .${layer} { fill: var(--${layer}); }`).join("\n")}
${(["news", "orders"] as Way[]).map((way) => `.office path.${way} { stroke: var(--${way}); fill: none; stroke-width: 1.8; }\n.office polygon.${way}, .office text.${way} { fill: var(--${way}); }`).join("\n")}
`;

const escape = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Close enough: letters differ in width, so lines are broken a little early. */
export function wrap(text: string, width: number, size: number): string[] {
  const most = Math.floor(width / (size * 0.46));
  const lines: string[] = [];
  for (const word of text.split(" ")) {
    const line = lines.at(-1);
    if (line !== undefined && line.length + 1 + word.length <= most) lines[lines.length - 1] = `${line} ${word}`;
    else lines.push(word);
  }
  return lines;
}

export interface TextLook {
  size?: number;
  look?: string;
  bold?: boolean;
  anchor?: "start" | "middle" | "end";
}

export function text(x: number, y: number, words: string, { size = 13, look = "", bold = false, anchor = "start" }: TextLook = {}): string {
  return `<text x="${x}" y="${y}" font-size="${size}"${look ? ` class="${look}"` : ""}${bold ? ` font-weight="650"` : ""}${anchor === "start" ? "" : ` text-anchor="${anchor}"`}>${escape(words)}</text>`;
}

export const lines = (x: number, y: number, all: string[], step: number, look: TextLook = {}): string =>
  all.map((line, index) => text(x, y + index * step, line, look)).join("");

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
  layer: Layer;
  title: string;
  /** Real names, in the code's own letters. */
  code?: string;
  about?: string;
}

/** A card with its layer's colour on the left. */
export function box({ x, y, w, h, layer, title, code, about }: Box): string {
  const left = x + 14;
  const top = y + 20;
  return [
    `<rect class="card" x="${x}" y="${y}" width="${w}" height="${h}" rx="5"/>`,
    `<rect class="${layer}" x="${x}" y="${y}" width="5" height="${h}" rx="2.5"/>`,
    text(left, top, title, { size: 14, bold: true }),
    code ? text(left, top + 16, code, { size: 11, look: "mono dim" }) : "",
    about ? lines(left, top + (code ? 32 : 17), wrap(about, w - 24, 12), 14.5, { size: 12, look: "dim" }) : "",
  ].join("");
}

export function frame(x: number, y: number, w: number, h: number, titleX: number, title: string): string {
  return `<rect class="frame" x="${x}" y="${y}" width="${w}" height="${h}" rx="8"/>${text(titleX, y + 20, title, { size: 12, look: "dim", bold: true })}`;
}

/** Along the points, with a head at the end. */
export function arrow(way: Way, points: [number, number][], label?: { x: number; y: number; words: string; anchor?: TextLook["anchor"] }): string {
  const [toX, toY] = points.at(-1)!;
  const [fromX, fromY] = points.at(-2)!;
  const angle = (Math.atan2(toY - fromY, toX - fromX) * 180) / Math.PI;
  const path = points.map(([x, y], index) => `${index === 0 ? "M" : "L"}${x} ${y}`).join(" ");
  return [
    `<path class="${way}" d="${path}"/>`,
    `<polygon class="${way}" points="1,0 -8,-4.5 -8,4.5" transform="translate(${toX} ${toY}) rotate(${Math.round(angle)})"/>`,
    label ? text(label.x, label.y, label.words, { size: 11.5, look: way, anchor: label.anchor ?? "start" }) : "",
  ].join("");
}

export function picture(height: number, about: string, content: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" class="office" viewBox="0 0 ${WIDTH} ${height}" width="${WIDTH}" height="${height}" role="img" aria-label="${escape(about)}"><style>${STYLE}</style><rect class="paper" width="${WIDTH}" height="${height}" rx="8"/>${content.replace(/></g, ">\n<")}</svg>\n`;
}
