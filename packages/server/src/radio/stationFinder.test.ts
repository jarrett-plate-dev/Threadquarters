import { describe, expect, it } from "vitest";
import { StationFinder } from "./stationFinder.ts";

const listed = (name: string, more: object = {}) => ({
  stationuuid: `id of ${name}`, name, url_resolved: `https://radio.example/${name}`, tags: "jazz,,blues,swing,soul", country: "Switzerland", clickcount: 1, hls: 0, ...more,
});

/** A list that answers by name with the first stations and by what they play with the second. */
const finder = (byName: object[], byTag: object[] = []) => {
  const asked: URL[] = [];
  const fetcher = async (url: string | URL | Request) => {
    asked.push(new URL(String(url)));
    return Response.json(asked.at(-1)!.searchParams.has("name") ? byName : byTag);
  };
  return { asked, finder: new StationFinder(fetcher as typeof fetch) };
};

describe("finding a radio station", () => {
  it("looks for the name and for the music, the most popular first and each one once", async () => {
    const { finder: found } = finder([listed("Swing"), listed("Jazz One", { clickcount: 5 })], [listed("Jazz One", { clickcount: 5 }), listed("Blue Note", { clickcount: 9 })]);
    expect((await found.find("Jazz")).map(({ name }) => name)).toEqual(["Blue Note", "Jazz One", "Swing"]);
  });

  it("says what a station plays and where it is from", async () => {
    const [station] = await finder([listed("Swing")]).finder.find("swing");
    expect(station).toEqual({ id: "id of Swing", name: "Swing", about: "jazz, blues, swing · Switzerland", stream: "https://radio.example/Swing" });
  });

  it("tidies up names that shout", async () => {
    const { finder: found } = finder([listed("- 0 N -  Lounge on Radio -", { clickcount: 3 }), listed(`Jazz ${"and more ".repeat(40)}`, { stationuuid: "long" }), listed(" --- ")]);
    const names = (await found.find("x")).map(({ name }) => name);
    expect([names.length, names[0], names[1]!.length <= 60, names[1]!.at(-1)]).toEqual([2, "0 N - Lounge on Radio", true, "…"]);
  });

  it("leaves out what the page couldn't play", async () => {
    const { finder: found } = finder([listed("Plain", { url_resolved: "http://radio.example/plain" }), listed("In pieces", { hls: 1 }), listed("Good"), { odd: true }]);
    expect((await found.find("x")).map(({ name }) => name)).toEqual(["Good"]);
  });

  it("asks another copy of the list when one is down", async () => {
    let calls = 0;
    const found = new StationFinder((async (url: string | URL | Request) => {
      calls += 1;
      if (String(url).includes("de1")) throw new Error("down");
      return Response.json([listed("Good")]);
    }) as typeof fetch);
    expect(await found.find("good")).toHaveLength(1);
    expect(calls).toBe(4);
  });

  it("says so when none of them answers", async () => {
    const found = new StationFinder((async () => new Response("", { status: 503 })) as typeof fetch);
    await expect(found.find("jazz")).rejects.toThrow("doesn't answer");
  });
});
