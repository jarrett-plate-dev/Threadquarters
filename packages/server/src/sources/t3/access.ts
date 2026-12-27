import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { z } from "zod";
import { KeyRefusedError } from "./line.ts";
import { readKey } from "./officeKey.ts";
import { t3Home } from "./t3Cli.ts";

const PATIENCE_MS = 5_000;

const runtimeSchema = z.object({ origin: z.url() });
const environmentSchema = z.object({ environmentId: z.string() });

export interface T3Access {
  origin: string;
  token: string;
  /** T3's own name for that computer, which its web app needs in links. */
  environmentId: string;
}

/** The way to one T3 Code. */
export interface WayIn {
  /** Read again for every connection: addresses and keys can change while the office runs. */
  read(): Promise<T3Access>;
  /** What to tell you when only a new key helps. */
  readonly refused: string;
}

export const thisComputer = (dataDir: string): WayIn => ({
  refused: "The office needs a new key to T3 Code.",
  async read() {
    const token = await readKey(dataDir);
    if (token === null) throw new KeyRefusedError();
    const runtime = await readFile(join(t3Home(), "userdata", "server-runtime.json"), "utf8").catch(() => {
      throw new Error("T3 Code isn't running.");
    });
    const { origin } = runtimeSchema.parse(JSON.parse(runtime));
    return { origin, token, environmentId: await askEnvironmentId(origin, "T3 Code isn't answering.") };
  },
});

export async function askEnvironmentId(origin: string, problem: string): Promise<string> {
  try {
    const response = await fetch(`${origin}/.well-known/t3/environment`, { signal: AbortSignal.timeout(PATIENCE_MS) });
    return environmentSchema.parse(await response.json()).environmentId;
  } catch {
    throw new Error(problem);
  }
}
