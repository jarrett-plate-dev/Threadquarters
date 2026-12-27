/**
 * The layer lines, as a test. A file that imports across one fails here, so the drawing in
 * docs/ARCHITECTURE.md stays true.
 */
import { globSync, readFileSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import { describe, expect, it } from "vitest";

const packages = join(import.meta.dirname, "..", "packages");

/** What each part may import, besides itself. Paths are folders or files; "npm:x" is an installed package. */
const MAY_IMPORT: Record<string, string[]> = {
  "core/src": [],

  "server/src/shared": [],
  "server/src/config.ts": [],
  "server/src/storage": [],
  "server/src/log": ["core/src", "server/src/shared"],
  "server/src/agents": ["core/src", "server/src/shared", "server/src/log"],
  "server/src/talk": ["core/src", "server/src/shared", "server/src/agents"],
  "server/src/work": ["core/src", "server/src/shared", "server/src/agents"],
  "server/src/board": ["core/src", "server/src/shared", "server/src/agents"],
  "server/src/cabinet": ["core/src", "server/src/shared", "server/src/agents", "server/src/log"],
  "server/src/room": ["core/src", "server/src/shared"],
  "server/src/timer": ["core/src", "server/src/shared", "server/src/log"],
  "server/src/shop": ["core/src", "server/src/shared", "server/src/agents", "server/src/timer"],
  "server/src/meeting": ["core/src", "server/src/shared", "server/src/agents"],
  "server/src/presence": ["core/src", "server/src/shared"],
  "server/src/radio": ["core/src", "npm:zod"],
  "server/src/actions": [
    "core/src", "server/src/agents", "server/src/board", "server/src/cabinet", "server/src/room", "server/src/shop", "server/src/timer",
    "server/src/meeting", "server/src/presence", "server/src/log",
  ],
  "server/src/gateway": [
    "core/src", "server/src/config.ts", "server/src/agents", "server/src/board", "server/src/cabinet", "server/src/room",
    "server/src/timer", "server/src/meeting", "server/src/presence", "server/src/radio", "server/src/log", "server/src/talk", "server/src/work", "server/src/shop", "server/src/actions", "npm:ws", "npm:zod",
  ],
  "server/src/sources/t3": ["core/src", "server/src/shared", "server/src/agents", "server/src/talk", "server/src/config.ts", "npm:ws", "npm:zod"],
  "server/src/sources/demo": ["core/src", "server/src/shared", "server/src/agents", "server/src/talk"],

  "web/src/link": ["core/src", "npm:@preact/signals"],
  "web/src/simulation": ["core/src"],
  "web/src/sound": ["core/src", "web/src/simulation"],
  "web/src/input": [],
  "web/src/shared": ["core/src"],
  "web/src/view": ["core/src", "web/src/simulation", "web/src/shared", "npm:three"],
  "web/src/ui": ["core/src", "web/src/link", "web/src/simulation/focus.ts", "web/src/shared", "npm:preact", "npm:@preact/signals"],
};

/** These put the parts together, so they may know everything. */
const COMPOSITION = ["server/src/office.ts", "server/src/main.ts", "server/src/demo.ts", "web/src/main.tsx", "web/src/wiring"];

const slashes = (path: string) => path.split(sep).join("/");
const isIn = (path: string, part: string) => path === part || path.startsWith(`${part}/`);
const files = globSync("*/src/**/*.{ts,tsx}", { cwd: packages })
  .map(slashes)
  .filter((file) => !file.includes(".test.") && !file.includes("/testing/") && !COMPOSITION.some((place) => isIn(file, place)));

function importsOf(file: string): string[] {
  const code = readFileSync(join(packages, file), "utf8");
  return [...code.matchAll(/^(?:import|export)\b[^;]*?from "([^"]+)"|^import "([^"]+)"|\bimport\("([^"]+)"\)/gm)].map((match) => {
    const target = (match[1] ?? match[2] ?? match[3])!;
    if (target.startsWith(".")) return slashes(relative(packages, join(packages, dirname(file), target)));
    if (target === "@office/core") return "core/src/index.ts";
    return target.startsWith("node:") ? "node" : `npm:${target}`;
  });
}

const partOf = (file: string) => Object.keys(MAY_IMPORT).filter((part) => isIn(file, part)).sort((a, b) => b.length - a.length)[0];

describe("layers", () => {
  it("give every file a place", () => {
    expect(files.filter((file) => !partOf(file))).toEqual([]);
  });

  it.each(Object.keys(MAY_IMPORT))("%s imports only what it may", (part) => {
    const allowed = [part, ...MAY_IMPORT[part]!];
    const mine = files.filter((file) => partOf(file) === part);
    expect(mine).not.toEqual([]);
    const strays = mine.flatMap((file) =>
      importsOf(file)
        .filter((target) => !(target === "node" && file.startsWith("server/")))
        .filter((target) => !allowed.some((place) => isIn(target, place)))
        .map((target) => `${file} -> ${target}`),
    );
    expect(strays).toEqual([]);
  });

  it("keep T3 Code out of everything but its own folder", () => {
    const elsewhere = files.filter((file) => !isIn(file, "server/src/sources/t3"));
    expect(elsewhere.filter((file) => /sources\/t3|orchestration\./.test(importsOf(file).join()))).toEqual([]);
  });
});
