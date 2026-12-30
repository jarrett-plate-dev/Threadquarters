/** Which script does what: the commands you type, and the ones that make people, furniture and sounds. */
import { lines, picture, text, wrap, type Layer } from "./svg.ts";

export interface Row {
  layer: Layer;
  /** What you type, or what goes in. */
  from: string;
  fromAbout: string;
  /** The script that runs. A path from the root; the tests check it. */
  script: string;
  about: string;
  result: string;
  resultAbout: string;
}

const NODE = "packages/server/src";

export const GROUPS: { title: string; heads: [string, string, string]; rows: Row[] }[] = [
  {
    title: "Using the office",
    heads: ["You type", "It runs", "You get"],
    rows: [
      { layer: "service", from: "npm start", fromAbout: "Every day. The first time nobody is there yet: you connect T3 Code inside", script: `${NODE}/main.ts`, about: "Gets everything ready, builds the page, then opens the office for the T3 Code on each of your computers", result: "127.0.0.1:4180", resultAbout: "Saves in .local: office.db and your keys" },
      { layer: "service", from: "npm run demo", fromAbout: "To try things out. Add “-- empty” for the first day, or “-- alone” to find one door locked", script: `${NODE}/demo.ts`, about: "The same with two pretend teams", result: "127.0.0.1:4180", resultAbout: "Saves nothing, costs nothing" },
      { layer: "shared", from: "Either of them", fromAbout: "By itself, before anything else", script: "tools/ready/ready.mjs", about: "Checks Node, fetches the packages the first time, and unzips people of your own, if you have any", result: "node_modules/", resultAbout: "Or it says what is missing, and what to do" },
    ],
  },
  {
    title: "Working on it",
    heads: ["You type", "It runs", "You get"],
    rows: [
      { layer: "service", from: "npm run dev:demo", fromAbout: "npm run dev for the real one", script: `${NODE}/demo.ts`, about: "The server, started again after every change", result: "127.0.0.1:4180", resultAbout: "Leave it running next to dev:web" },
      { layer: "screen", from: "npm run dev:web", fromAbout: "In a second window", script: "packages/web/vite.config.ts", about: "The page, updated while you type. Passes the socket on to the server", result: "localhost:5180", resultAbout: "Open this one" },
      { layer: "shared", from: "npm run check", fromAbout: "Before you call it done", script: "tests", about: "Types first, then every test, also the ones that guard the layers", result: "Pass or fail", resultAbout: "Drawings and clips included" },
      { layer: "shared", from: "npm run docs", fromAbout: "After changing a flow or a folder", script: "tools/docs/draw.ts", about: "Draws the pictures in the documentation", result: "docs/diagrams/*.svg", resultAbout: "A test fails when they are old" },
    ],
  },
  {
    title: "Making people, furniture and sounds",
    heads: ["Goes in", "It runs", "Comes out, and who uses it"],
    rows: [
      { layer: "life", from: "Nothing, or Mixamo people", fromAbout: "Six simple ones made from numbers, or six from Mixamo", script: "tools/assets/build_people.py", about: "people/figures.py makes the simple ones, people/bodies.py the others", result: "Six .glb files", resultAbout: "view/people/wardrobe.ts" },
      { layer: "life", from: "Movements", fromAbout: "Made by hand in moves.py, poses.py and stand_ins.py, or Mixamo recordings", script: "tools/assets/build_people.py", about: "people/clips.py gives every body the same 70 clips", result: "Clips inside the .glb", resultAbout: "simulation/pose.ts says when" },
      { layer: "screen", from: "Quaternius furniture", fromAbout: "And a revolver. Free for anything", script: "tools/assets/build_furniture.py", about: "Life size, one named piece each", result: "furniture.glb", resultAbout: "view/room/furnitureShop.ts" },
      { layer: "screen", from: "Kenney sounds", fromAbout: "Free for anything", script: "tools/assets/build_sounds.py", about: "Cut, layered and levelled. cartoon.py works out the whistles, bangs, flames and cheers", result: "public/sounds/*.mp3", resultAbout: "sound/speaker.ts" },
    ],
  },
];

const COLUMNS = [{ x: 16, w: 206 }, { x: 246, w: 290 }, { x: 560, w: 184 }] as const;
const SMALL = 12;
const STEP = 14.5;

export function scripts(): string {
  let y = 20;
  const content: string[] = [];
  for (const { title, heads, rows } of GROUPS) {
    content.push(text(16, y + 14, title, { size: 16, bold: true }));
    heads.forEach((head, index) => content.push(text(COLUMNS[index]!.x + 12, y + 38, head, { size: 11.5, look: "dim" })));
    y += 46;
    for (const row of rows) {
      const cells = [
        { title: row.from, code: row.from.startsWith("npm"), about: row.fromAbout },
        { title: row.script.replace("packages/server/src/", "server/src/"), code: true, about: row.about },
        { title: row.result, code: /[./:]/.test(row.result), about: row.resultAbout },
      ].map((cell, index) => ({ ...cell, ...COLUMNS[index]!, words: cell.about ? wrap(cell.about, COLUMNS[index]!.w - 22, SMALL) : [] }));
      const height = 30 + Math.max(...cells.map(({ words }) => words.length)) * STEP + 4;
      for (const cell of cells) {
        content.push(
          `<rect class="card" x="${cell.x}" y="${y}" width="${cell.w}" height="${height}" rx="5"/>`,
          text(cell.x + 12, y + 20, cell.title, { size: cell.code ? 11.5 : 13, bold: true, look: cell.code ? "mono" : "" }),
          lines(cell.x + 12, y + 37, cell.words, STEP, { size: SMALL, look: "dim" }),
        );
      }
      content.push(`<rect class="${row.layer}" x="${COLUMNS[1].x}" y="${y}" width="5" height="${height}" rx="2.5"/>`);
      for (const { x, w } of COLUMNS.slice(0, 2)) {
        const middle = y + height / 2;
        content.push(`<path class="rule" style="stroke:var(--dim);stroke-width:1.5" d="M${x + w + 3} ${middle} h14"/><polygon points="1,0 -7,-4 -7,4" style="fill:var(--dim)" transform="translate(${x + w + 21} ${middle})"/>`);
      }
      y += height + 8;
    }
    y += 18;
  }
  return picture(y - 6, "The scripts of Agent Office, what each runs and what comes out", content.join(""));
}

