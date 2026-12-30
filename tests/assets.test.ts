/** The scripts in tools/assets and the page agree on names and lengths. They are written in different languages, so nothing else would notice. */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { GESTURES } from "../packages/web/src/simulation/pose.ts";
import { SOUNDS } from "../packages/web/src/sound/sounds.ts";
import { CLIPS } from "../packages/web/src/view/people/clips.ts";
import { PEOPLE } from "../packages/web/src/view/people/wardrobe.ts";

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

describe("the simple people that come with the project", () => {
  it("have a movement of their own for every recording", () => {
    const recorded = [...script("people/clips.py").matchAll(/^ {4}"([\w-]+)": \([\d.]+, Recording/gm)].map(([, name]) => name);
    const standIns = [...script("people/stand_ins.py").split("STAND_INS")[1]!.matchAll(/"([\w-]+)": \(/g)].map(([, name]) => name);
    expect(standIns.sort()).toEqual(recorded.sort());
  });

  it.each(PEOPLE)("%s can do everything, for as long as the simulation waits", (person) => {
    const lengths = clipsIn(readFileSync(join(root, "packages/web/public/people", `${person}.glb`)));
    expect([...lengths.keys()].sort()).toEqual([...CLIPS].sort());
    for (const [clip, seconds] of Object.entries(GESTURES)) expect(Math.abs(lengths.get(clip)! - seconds), clip).toBeLessThan(0.15);
  });
});

/** Each clip in a .glb file and how long it takes, from the description at its beginning. */
function clipsIn(file: Buffer): Map<string, number> {
  const { animations, accessors } = JSON.parse(file.toString("utf8", 20, 20 + file.readUInt32LE(12)));
  const length = (samplers: { input: number }[]) => Math.max(...samplers.map(({ input }) => accessors[input].max[0]));
  return new Map(animations.map(({ name, samplers }: { name: string; samplers: { input: number }[] }) => [name, length(samplers)]));
}

it("every version of every sound is there", () => {
  const files = Object.entries(SOUNDS).flatMap(([name, versions]) => Array.from({ length: versions }, (_, index) => `${name}-${index + 1}.mp3`));
  expect(files.filter((file) => !existsSync(join(root, "packages/web/public/sounds", file)))).toEqual([]);
});
