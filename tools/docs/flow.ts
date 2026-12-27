/** Draws a flow as a line through the layers: one stop for each step, with the code that does it. */
import { WIDTH, lines, picture, text, wrap, type Layer } from "./svg.ts";

const LANES = {
  t3: { name: "T3 Code", layer: "outside" },
  sources: { name: "T3 adapter", layer: "adapter" },
  services: { name: "Services", layer: "service" },
  gateway: { name: "Gateway", layer: "line" },
  link: { name: "Link", layer: "line" },
  simulation: { name: "Simulation", layer: "life" },
  screen: { name: "See and hear", layer: "screen" },
  you: { name: "You", layer: "you" },
} as const satisfies Record<string, { name: string; layer: Layer }>;
export type Lane = keyof typeof LANES;

export interface Step {
  lane: Lane;
  /** Who does it, in a word or two. */
  who: string;
  what: string;
  /** "file under packages/ > name in that file". The tests look it up. */
  code?: string;
}

export interface Flow {
  file: string;
  title: string;
  steps: Step[];
}

const FIRST_LANE = 30;
const LANE_GAP = 25;
const WORDS_AT = FIRST_LANE + Object.keys(LANES).length * LANE_GAP + 6;
const WORDS_WIDTH = WIDTH - WORDS_AT - 20;
const HEAD = 104;
const LINE = 16;

const laneAt = (lane: Lane) => FIRST_LANE + Object.keys(LANES).indexOf(lane) * LANE_GAP;

export function drawFlow({ title, steps }: Flow): string {
  let y = HEAD + 22;
  const stops = steps.map((step) => {
    const words = wrap(step.what, WORDS_WIDTH, 13);
    const stop = { ...step, words, x: laneAt(step.lane), y };
    y += LINE * (1 + words.length) + (step.code ? 14 : 0) + 15;
    return stop;
  });
  const height = y + 2;

  const lanes = Object.entries(LANES).map(([lane, { name }]) => {
    const x = laneAt(lane as Lane);
    return `<path class="rule" d="M${x} ${HEAD - 4} V${height - 14}"/><g transform="translate(${x + 4} ${HEAD - 12}) rotate(-52)">${text(0, 0, name, { size: 11.5, look: "dim" })}</g>`;
  });
  const track = stops.slice(1).map((stop, index) => {
    const before = stops[index]!;
    const middle = (before.y + stop.y) / 2;
    return `<path class="rule" style="stroke:var(--ink);stroke-width:1.6" d="M${before.x} ${before.y} C${before.x} ${middle} ${stop.x} ${middle} ${stop.x} ${stop.y}"/>`;
  });
  const marks = stops.map(({ x, y: at, lane, who, words, code }, index) => {
    const { layer } = LANES[lane];
    return [
      `<circle class="${layer}" cx="${x}" cy="${at}" r="9.5"/>`,
      `<text x="${x}" y="${at + 4}" font-size="11" font-weight="700" text-anchor="middle" style="fill:var(--card)">${index + 1}</text>`,
      text(WORDS_AT, at + 4, who, { size: 13, bold: true, look: layer }),
      lines(WORDS_AT, at + 4 + LINE, words, LINE, { size: 13 }),
      code ? text(WORDS_AT, at + 3 + LINE * (1 + words.length), code.replace(" > ", "  "), { size: 10.5, look: "mono dim" }) : "",
    ].join("");
  });
  return picture(height, title, [text(WORDS_AT, 40, title, { size: 17, bold: true }), ...lanes, ...track, ...marks].join(""));
}
