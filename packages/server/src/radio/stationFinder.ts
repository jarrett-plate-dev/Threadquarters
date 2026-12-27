import type { Station } from "@office/core";
import { z } from "zod";

/** The same list everywhere. When one doesn't answer, the next one is asked. */
const COPIES = ["https://de1.api.radio-browser.info", "https://fi1.api.radio-browser.info", "https://at1.api.radio-browser.info"];
const LONGEST_WAIT_MS = 6_000;
const MOST = 24;
const TAGS_SHOWN = 3;
const LONGEST_NAME = 60;

/** Some put dashes around their name to be the first in the list, or a whole advertisement behind it. */
function tidy(name: string): string {
  const plain = name.replace(/\s+/g, " ").replace(/^[-–_*.:|+~# ]+|[-–_*:|+~# ]+$/g, "");
  return plain.length > LONGEST_NAME ? `${plain.slice(0, LONGEST_NAME - 1).trimEnd()}…` : plain;
}

const stationSchema = z.object({
  stationuuid: z.string().min(1).max(100),
  name: z.string().transform(tidy).pipe(z.string().min(1)),
  /** Only over https, or the office's page may not play it on your phone. */
  url_resolved: z.string().startsWith("https://"),
  tags: z.string(),
  country: z.string(),
  /** How many people listened lately. */
  clickcount: z.number(),
  /** In a form that not every browser plays. */
  hls: z.literal(0),
});
type Listed = z.infer<typeof stationSchema>;

/**
 * Looks up radio stations in the Radio Browser, a free list that listeners keep together. The
 * server asks and not the page, so nobody out there gets to see the address of your office.
 */
export class StationFinder {
  readonly #fetch: typeof fetch;

  constructor(fetcher: typeof fetch = fetch) {
    this.#fetch = fetcher;
  }

  /** By name or by what they play, the most popular first. */
  async find(words: string): Promise<Station[]> {
    const found = (await Promise.all([this.#ask({ name: words }), this.#ask({ tag: words.toLowerCase() })])).flat();
    const best = found.toSorted((a, b) => b.clickcount - a.clickcount);
    return onceEach(best).slice(0, MOST).map(translate);
  }

  async #ask(by: Record<string, string>): Promise<Listed[]> {
    const wanted = new URLSearchParams({ ...by, order: "clickcount", reverse: "true", hidebroken: "true", is_https: "true", limit: String(MOST * 2) });
    for (const copy of COPIES) {
      const answer = await this.#read(`${copy}/json/stations/search?${wanted}`);
      if (answer) return answer.flatMap((station) => stationSchema.safeParse(station).data ?? []);
    }
    throw new Error("The list of radio stations doesn't answer right now. The buttons above still work.");
  }

  async #read(url: string): Promise<unknown[] | null> {
    try {
      const response = await this.#fetch(url, { headers: { "user-agent": "office-radio/1.0" }, signal: AbortSignal.timeout(LONGEST_WAIT_MS) });
      return response.ok ? z.array(z.unknown()).parse(await response.json()) : null;
    } catch {
      return null;
    }
  }
}

/** Many are in the list several times. */
function onceEach(stations: Listed[]): Listed[] {
  const seen = new Set<string>();
  return stations.filter(({ name, url_resolved }) => {
    const keys = [name.toLowerCase(), url_resolved];
    const isNew = !keys.some((key) => seen.has(key));
    for (const key of keys) seen.add(key);
    return isNew;
  });
}

function translate({ stationuuid, name, url_resolved, tags, country }: Listed): Station {
  const plays = tags.split(",").filter((tag) => tag.trim() !== "").slice(0, TAGS_SHOWN).join(", ");
  return { id: stationuuid, name, about: [plays, country].filter((part) => part !== "").join(" · "), stream: url_resolved };
}
