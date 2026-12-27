/** The scripts in tools/assets and the page agree on names and lengths. They are written in different languages, so nothing else would notice. */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { GESTURES } from "../packages/web/src/simulation/pose.ts";
import { SOUNDS } from "../packages/web/src/sound/sounds.ts";
import { CLIPS } from "../packages/web/src/view/people/clips.ts";

const root = join(import.meta.dirname, "..");
const script = (file: string) => readFileSync(join(root, "tools/assets", file), "utf8");

describe("the clips made in Blender", () => {
  const made = new Map([...script("people/clips.py").matchAll(/^ {4}"([\w-]+)": \(([\d.]+), /gm)].map(([, name, seconds]) => [name, Number(seconds)]));

  it("are the ones people play", () => {
    expect([...made.keys()].sort()).toEqual([...CLIPS].sort());
  });

  it("take as long as the simulation waits for them", () => {
    expect(Object.fromEntries(Object.keys(GESTURES).map((name) => [name, made.get(name)]))).toEqual(GESTURES);
  });

  it("are all shown in docs/ASSETS.md", () => {
    const page = readFileSync(join(root, "docs/ASSETS.md"), "utf8");
    const shown = [...page.matchAll(/src="(moves\/[^"]+\/([\w-]+)\.png)"/g)].filter(([, picture]) => existsSync(join(root, "docs", picture!)));
    expect(shown.map(([, , name]) => name).sort()).toEqual([...CLIPS].sort());
  });
});

it("every version of every sound is there", () => {
  const files = Object.entries(SOUNDS).flatMap(([name, versions]) => Array.from({ length: versions }, (_, index) => `${name}-${index + 1}.mp3`));
  expect(files.filter((file) => !existsSync(join(root, "packages/web/public/sounds", file)))).toEqual([]);
});
