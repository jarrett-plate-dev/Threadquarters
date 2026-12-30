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
      { layer: "service", from: "npm start", fromAbout: "What you normally use. The first time it's empty and you connect T3 Code inside", script: `${NODE}/main.ts`, about: "Gets everything ready, builds the page and starts the office with every T3 Code you've connected", result: "127.0.0.1:4180", resultAbout: "Saves office.db and your keys in .local" },
      { layer: "service", from: "npm run demo", fromAbout: "For trying things out. Add “-- empty” for an empty office, or “-- alone” for one team and a locked door", script: `${NODE}/demo.ts`, about: "Same thing with two fake teams", result: "127.0.0.1:4180", resultAbout: "Doesn't save or cost anything" },
      { layer: "shared", from: "Both of those", fromAbout: "Runs by itself before anything else", script: "tools/ready/ready.mjs", about: "Checks your Node version, installs the packages the first time, and unzips your own people if you have any", result: "node_modules/", resultAbout: "Or it tells you what's missing and what to do" },
    ],
  },
  {
    title: "Working on it",
    heads: ["You type", "It runs", "You get"],
    rows: [
      { layer: "service", from: "npm run dev:demo", fromAbout: "Use npm run dev for your real agents", script: `${NODE}/demo.ts`, about: "The server. Restarts after every change", result: "127.0.0.1:4180", resultAbout: "Keep it running next to dev:web" },
      { layer: "screen", from: "npm run dev:web", fromAbout: "In a second terminal", script: "packages/web/vite.config.ts", about: "The page. Updates while you type, and passes the socket on to the server", result: "localhost:5180", resultAbout: "Open this one" },
      { layer: "shared", from: "npm run check", fromAbout: "Before you commit", script: "tests", about: "Types first, then all the tests, including the ones that check who imports what", result: "Pass or fail", resultAbout: "Checks the diagrams and animations too" },
      { layer: "shared", from: "npm run docs", fromAbout: "After changing a flow or a folder", script: "tools/docs/draw.ts", about: "Draws the diagrams in the docs", result: "docs/diagrams/*.svg", resultAbout: "A test fails if they're out of date" },
    ],
  },
  {
    title: "Making people, furniture and sounds",
    heads: ["What goes in", "It runs", "What comes out, and what uses it"],
    rows: [
      { layer: "life", from: "Nothing, or Mixamo people", fromAbout: "Six simple ones built from scratch, or six from Mixamo", script: "tools/assets/build_people.py", about: "people/figures.py builds the simple ones, people/bodies.py does the Mixamo ones", result: "Six .glb files", resultAbout: "view/people/wardrobe.ts" },
      { layer: "life", from: "Animations", fromAbout: "Written in moves.py, poses.py and stand_ins.py, or recordings from Mixamo", script: "tools/assets/build_people.py", about: "people/clips.py gives everybody the same 70 clips", result: "Clips inside the .glb", resultAbout: "simulation/pose.ts picks which one plays" },
      { layer: "screen", from: "Quaternius furniture", fromAbout: "Plus a revolver. All CC0", script: "tools/assets/build_furniture.py", about: "Scales it all to real size and names each piece", result: "furniture.glb", resultAbout: "view/room/furnitureShop.ts" },
      { layer: "screen", from: "Kenney sounds", fromAbout: "Also CC0", script: "tools/assets/build_sounds.py", about: "Cuts, layers and levels them. cartoon.py makes the whistles, bangs, flames and cheers", result: "public/sounds/*.mp3", resultAbout: "sound/speaker.ts" },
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
  return picture(y - 6, "The scripts of Threadquarters, what each runs and what comes out", content.join(""));
}

