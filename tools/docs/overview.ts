/** Every part and what goes between them. */
import { arrow, box, frame, picture, text, type Box } from "./svg.ts";

const COLUMN = 174;
const GAP = 22;
const column = (index: number) => 36 + index * (COLUMN + GAP);
const FULL = 3 * COLUMN + 2 * GAP;
const RIGHT = column(0) + FULL;
const HIGH = 78;
const LOW = 62;

const ROW = { sources: 146, people: 270, work: 378, house: 496, fun: 594, more: 692, gateway: 798, link: 964, room: 1062, senses: 1170 };
/** The lowest rows of services leave this much free, for what passes them. */
const PASSAGE = 40;

/** `folder` is under packages/. The tests check that it is there, and that no folder is missing here. */
type Part = Box & { folder: string };

export const PARTS = {
  t3: { folder: "server/src/sources/t3", layer: "adapter", x: column(0), y: ROW.sources, w: 2 * COLUMN + GAP, h: HIGH, title: "T3 Code adapter", code: "sources/t3", about: "The only code that knows T3 Code. Checks every message and turns threads into agents." },
  demo: { folder: "server/src/sources/demo", layer: "adapter", x: column(2), y: ROW.sources, w: COLUMN, h: HIGH, title: "Pretend team", code: "sources/demo", about: "Takes the adapter's place in npm run demo." },
  agents: { folder: "server/src/agents", layer: "service", x: column(0), y: ROW.people, w: COLUMN, h: HIGH, title: "Roster", code: "agents/", about: "Who is in the room, and where to call them." },
  log: { folder: "server/src/log", layer: "service", x: column(1), y: ROW.people, w: COLUMN, h: HIGH, title: "Office log ●", code: "log/", about: "The audit log. Lines can only be added." },
  talk: { folder: "server/src/talk", layer: "service", x: column(2), y: ROW.people, w: COLUMN, h: HIGH, title: "Talk", code: "talk/", about: "What is said at a desk, and your voice in words." },
  board: { folder: "server/src/board", layer: "service", x: column(0), y: ROW.work, w: COLUMN, h: HIGH, title: "Board ●", code: "board/", about: "Lays out the cards, carries out moves." },
  cabinet: { folder: "server/src/cabinet", layer: "service", x: column(1), y: ROW.work, w: COLUMN, h: HIGH, title: "Filing cabinet ●", code: "cabinet/", about: "Finds the advice in final replies." },
  actions: { folder: "server/src/actions", layer: "service", x: column(2), y: ROW.work, w: COLUMN, h: HIGH, title: "Actions", code: "actions/", about: "The one door for all you do. Logs it first." },
  room: { folder: "server/src/room", layer: "service", x: column(0) + PASSAGE, y: ROW.house, w: COLUMN - PASSAGE, h: HIGH, title: "Room ●", code: "room/", about: "What you moved, and holes you kicked." },
  timer: { folder: "server/src/timer", layer: "service", x: column(1) + PASSAGE, y: ROW.house, w: COLUMN - PASSAGE, h: HIGH, title: "Timer ●", code: "timer/", about: "Your focus time, page open or not." },
  meeting: { folder: "server/src/meeting", layer: "service", x: column(2) + PASSAGE, y: ROW.house, w: COLUMN - PASSAGE, h: HIGH, title: "Meeting", code: "meeting/", about: "What agents have to report." },
  shop: { folder: "server/src/shop", layer: "service", x: column(0) + PASSAGE, y: ROW.fun, w: COLUMN - PASSAGE, h: HIGH, title: "Shop ●", code: "shop/", about: "Pays for work, and sells you fun." },
  watch: { folder: "server/src/work", layer: "service", x: column(1) + PASSAGE, y: ROW.fun, w: COLUMN - PASSAGE, h: HIGH, title: "Work watch", code: "work/", about: "Who reads, builds or tests." },
  presence: { folder: "server/src/presence", layer: "service", x: column(0) + PASSAGE, y: ROW.more, w: COLUMN - PASSAGE, h: HIGH, title: "Presence ●", code: "presence/", about: "When you left, and came back." },
  radio: { folder: "server/src/radio", layer: "service", x: column(1) + PASSAGE, y: ROW.more, w: COLUMN - PASSAGE, h: HIGH, title: "Stations", code: "radio/", about: "Finds radio stations for you." },
  gateway: { folder: "server/src/gateway", layer: "line", x: column(0), y: ROW.gateway, w: FULL, h: LOW, title: "Gateway", code: "gateway/", about: "Passes messages on, serves the page, and lets nobody in but you." },
  link: { folder: "web/src/link", layer: "line", x: column(0), y: ROW.link, w: FULL, h: LOW, title: "Link", code: "link/", about: "The socket, and a store with what the server last said." },
  simulation: { folder: "web/src/simulation", layer: "life", x: column(0), y: ROW.room, w: 2 * COLUMN + GAP, h: HIGH, title: "Simulation", code: "simulation/", about: "Who sits, walks, carries and flies. Knows nothing about 3D or the page." },
  ui: { folder: "web/src/ui", layer: "screen", x: column(2), y: ROW.room, w: COLUMN, h: HIGH, title: "Screens", code: "ui/", about: "Board, talk, meeting, shop, logbook." },
  view: { folder: "web/src/view", layer: "screen", x: column(0), y: ROW.senses, w: COLUMN, h: HIGH, title: "View", code: "view/", about: "Draws the simulation in 3D. Moves nobody." },
  sound: { folder: "web/src/sound", layer: "screen", x: column(1), y: ROW.senses, w: COLUMN, h: HIGH, title: "Sound", code: "sound/", about: "Steps, doors, crashes. Rings when you're needed." },
  input: { folder: "web/src/input", layer: "screen", x: column(2), y: ROW.senses, w: COLUMN, h: HIGH, title: "Keys, touch, voice", code: "input/", about: "Walks you around, and hears you talk." },
} satisfies Record<string, Part>;

/** The files of core, and what they settle for both sides. */
export const CORE: Record<string, string[]> = {
  "agent.ts": ["What an agent is,", "and when it's in", "the room"],
  "talk.ts": ["Who says what", "to whom"],
  "pictures.ts": ["How a text shows", "a picture"],
  "board.ts": ["Which card goes", "in which column,", "and what a move", "means"],
  "order.ts": ["Which model, and", "where to work"],
  "cabinet.ts": ["Advice, and what", "you can decide"],
  "log.ts": ["One line in the", "audit log"],
  "meeting.ts": ["How far an agent", "is, and what held", "it up"],
  "away.ts": ["The time you", "weren't there"],
  "room.ts": ["What stands", "elsewhere, and", "what is broken"],
  "timer.ts": ["Your timer, and", "what you focused"],
  "work.ts": ["Reading, building", "or testing"],
  "shop.ts": ["What there is to", "buy, for how much"],
  "radio.ts": ["A radio station"],
  "protocol.ts": ["Every message", "over the socket"],
};

const bottom = ({ y, h }: Box) => y + h;
const NEWS = column(0) + 70;
const ORDERS = column(2) + 96;
/** What passes the lowest rows of services, in the space they leave. */
const passing = (index: number) => column(index) + PASSAGE / 2;
/** The free lanes beside and between the columns. */
const AFTER_FIRST = column(1) - GAP / 2;
const BETWEEN = column(2) - GAP / 2;
const BESIDE = RIGHT + 13;
const BEFORE = column(0) - 10;

export function overview(): string {
  const p = PARTS;
  const down = (from: Box, to: Box, x: number) => arrow("news", [[x, bottom(from)], [x, to.y - 2]]);
  const up = (from: Box, to: Box, x: number) => arrow("orders", [[x, from.y], [x, bottom(to) + 2]]);
  /** Joins what goes down to the gateway already. */
  const joinsNews = (from: Box, index: number) => arrow("news", [[from.x, from.y + 39], [passing(index) + 2, from.y + 39]]);
  /** The gateway asks these itself. It isn't something you do, so it doesn't belong in the log. */
  const askedBy = (service: Box) => [down(service, p.gateway, service.x + 44), up(p.gateway, service, service.x + 90)];
  const underWork = bottom(p.board) + 20;
  const overWork = p.board.y - 14;

  return picture(1338, "The parts of Agent Office and what goes between them", [
    text(20, 40, "T3 Code", { size: 16, bold: true }),
    text(20, 58, "Runs the agents. A program of its own, one on each of your computers.", { size: 12, look: "dim" }),
    `<path class="rule" d="M16 72 H628"/>`,
    frame(16, 114, 612, 762, NEWS + 10, "Server: one Node process on your PC"),
    frame(16, 932, 612, 332, NEWS + 10, "Page: in your browser"),

    arrow("news", [[NEWS, 72], [NEWS, p.t3.y - 2]], { x: NEWS + 10, y: 97, words: "live feed: threads and messages" }),
    arrow("orders", [[390, p.t3.y], [390, 74]], { x: 400, y: 97, words: "ask, start, sign off" }),

    down(p.t3, p.agents, NEWS),
    text(NEWS + 10, 252, "agents", { size: 11.5, look: "news" }),
    arrow("news", [[column(1) - GAP, ROW.people + 39], [column(1) - 2, ROW.people + 39]]),
    arrow("news", [[340, bottom(p.t3)], [340, 256], [ORDERS, 256], [ORDERS, p.talk.y - 2]], { x: 332, y: 246, words: "what is said", anchor: "end" }),
    down(p.agents, p.board, NEWS),
    arrow("news", [[NEWS, overWork], [column(1) + 60, overWork], [column(1) + 60, p.cabinet.y - 2]], { x: NEWS + 26, y: overWork - 4, words: "changes" }),
    down(p.board, p.gateway, passing(0)),
    down(p.cabinet, p.gateway, passing(1)),
    joinsNews(p.room, 0),
    joinsNews(p.timer, 1),
    joinsNews(p.shop, 0),
    joinsNews(p.watch, 1),
    down(p.meeting, p.gateway, p.meeting.x + p.meeting.w / 2),
    ...askedBy(p.presence),
    ...askedBy(p.radio),
    arrow("news", [[RIGHT, ROW.people + 39], [BESIDE, ROW.people + 39], [BESIDE, ROW.gateway + 31], [RIGHT + 2, ROW.gateway + 31]]),

    up(p.gateway, p.actions, passing(2)),
    arrow("orders", [[column(2) + 130, bottom(p.actions)], [column(2) + 130, p.meeting.y - 2]]),
    arrow("orders", [[column(2), ROW.work + 26], [BETWEEN, ROW.work + 26], [BETWEEN, 240], [390, 240], [390, bottom(p.t3) + 2]]),
    arrow("orders", [[column(2), ROW.work + 52], [BETWEEN, ROW.work + 52], [BETWEEN, underWork], [column(0) + 130, underWork], [column(0) + 130, bottom(p.board) + 2]]),
    arrow("orders", [[column(1) + 130, underWork], [column(1) + 130, bottom(p.cabinet) + 2]]),
    arrow("orders", [[column(0) + 130, underWork], [column(0) + 130, p.room.y - 2]]),
    arrow("orders", [[column(1) + 130, underWork], [column(1) + 130, p.timer.y - 2]]),
    arrow("orders", [[AFTER_FIRST, underWork], [AFTER_FIRST, p.shop.y + 39], [p.shop.x + p.shop.w + 2, p.shop.y + 39]]),

    arrow("orders", [[column(0), ROW.work + 39], [BEFORE, ROW.work + 39], [BEFORE, ROW.sources + 39], [column(0) - 2, ROW.sources + 39]]),

    down(p.gateway, p.link, NEWS),
    up(p.link, p.gateway, ORDERS),
    text(313, 900, "one WebSocket", { size: 13, bold: true, anchor: "middle" }),
    text(313, 916, "core/protocol.ts", { size: 11, look: "mono dim", anchor: "middle" }),
    text(NEWS + 10, 908, "news", { size: 11.5, look: "news" }),
    text(ORDERS + 10, 908, "actions", { size: 11.5, look: "orders" }),

    down(p.link, p.simulation, NEWS),
    down(p.link, p.ui, column(2) + 50),
    up(p.ui, p.link, ORDERS),
    down(p.simulation, p.view, NEWS),
    down(p.simulation, p.sound, column(1) + 60),
    arrow("orders", [[column(2) + 50, p.input.y], [column(2) + 50, p.input.y - 15], [390, p.input.y - 15], [390, bottom(p.simulation) + 2]]),

    ...Object.values(p).map(box),
    core(640, 114, 108, 1150),

    text(20, 1292, "You", { size: 16, bold: true, look: "you" }),
    text(52, 1292, "see and hear it, walk around, and decide.", { size: 13 }),
    text(20, 1318, "●", { size: 12 }),
    text(34, 1318, "saves in .local/office.db", { size: 12, look: "dim" }),
    arrow("news", [[214, 1314], [244, 1314]], { x: 252, y: 1318, words: "what happens" }),
    arrow("orders", [[356, 1314], [386, 1314]], { x: 394, y: 1318, words: "what you do" }),
  ].join(""));
}

/** Beside everything, because both sides use it. */
function core(x: number, y: number, w: number, h: number): string {
  const left = x + 10;
  const small = (top: number, all: string[]) => all.map((line, index) => text(left, top + index * 14, line, { size: 11.5, look: "dim" })).join("");
  let top = y + 126;
  const files = Object.entries(CORE).map(([file, about]) => {
    const entry = text(left, top, file, { size: 11.5, look: "mono", bold: true }) + small(top + 16, about);
    top += 16 + about.length * 14 + 14;
    return entry;
  });
  return [
    `<rect class="card" x="${x}" y="${y}" width="${w}" height="${h}" rx="5"/>`,
    `<rect class="shared" x="${x}" y="${y}" width="${w}" height="5" rx="2.5"/>`,
    text(left, y + 28, "Core", { size: 14, bold: true }),
    text(left, y + 44, "packages/core", { size: 11, look: "mono dim" }),
    small(y + 64, ["Words and rules", "that both sides", "share"]),
    ...files,
    small(y + h - 72, ["Imports nothing.", "Server and page", "never import", "each other."]),
  ].join("");
}
