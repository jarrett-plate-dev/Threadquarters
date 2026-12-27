/** The drawings in docs/ name real files and functions. A renamed one fails here, and so does a picture that wasn't drawn again. */
import { existsSync, globSync, readFileSync } from "node:fs";
import { join, sep } from "node:path";
import { describe, expect, it } from "vitest";
import { drawings } from "../tools/docs/drawings.ts";
import { FLOWS } from "../tools/docs/flows.ts";
import { CORE, PARTS } from "../tools/docs/overview.ts";
import { GROUPS } from "../tools/docs/scripts.ts";

const root = join(import.meta.dirname, "..");
const read = (file: string) => readFileSync(join(root, file), "utf8").replace(/\r\n/g, "\n");

/** Small helpers for the others, one for the tests, and what main.tsx ties the parts together with. */
const NOT_DRAWN = ["server/src/shared", "server/src/storage", "server/src/sources", "server/src/testing", "web/src/shared", "web/src/wiring"];

describe("the overview", () => {
  it("shows every folder there is, and no other", () => {
    const folders = globSync("{server,web}/src/{*,sources/*}/", { cwd: join(root, "packages") }).map((folder) => folder.split(sep).join("/").replace(/\/$/, ""));
    const drawn = Object.values(PARTS).map(({ folder }) => folder);
    expect(drawn.toSorted()).toEqual(folders.filter((folder) => !NOT_DRAWN.includes(folder)).toSorted());
  });

  it("shows every file of core", () => {
    const files = globSync("*.ts", { cwd: join(root, "packages/core/src") }).filter((file) => file !== "index.ts" && !file.includes(".test."));
    expect(Object.keys(CORE).toSorted()).toEqual(files.toSorted());
  });
});

it.each(FLOWS)("$title: every step is in the code", ({ steps }) => {
  const missing = steps.flatMap(({ code }) => {
    if (!code) return [];
    const [file, name] = code.split(" > ") as [string, string];
    const path = `packages/${file}`;
    return existsSync(join(root, path)) && new RegExp(`(?<![\\w#])${name}\\b`).test(read(path)) ? [] : [code];
  });
  expect(missing).toEqual([]);
});

it("the scripts chart names scripts and commands that exist", () => {
  const { scripts } = JSON.parse(read("package.json")) as { scripts: Record<string, string> };
  const rows = GROUPS.flatMap((group) => group.rows);
  expect(rows.filter(({ script }) => !existsSync(join(root, script)))).toEqual([]);
  const typed = rows.flatMap(({ from }) => (from.startsWith("npm") ? [from.split(" ").at(-1)!] : []));
  expect(typed.filter((command) => !(command in scripts))).toEqual([]);
});

it.each([...drawings()])("%s is up to date (npm run docs)", (file, svg) => {
  expect(read(`docs/diagrams/${file}`)).toBe(svg);
});
