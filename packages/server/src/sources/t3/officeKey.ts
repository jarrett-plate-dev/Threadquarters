/**
 * The office's own key to the T3 Code on this computer. It can read threads and act on them. It
 * can't change T3's settings, files or access.
 */
import { join } from "node:path";
import { KEY, readKeyFile, writeKeyFile } from "./keyFile.ts";
import { runT3 } from "./t3Cli.ts";

const SCOPES = ["--scope", "orchestration:read", "--scope", "orchestration:operate"];

const fileIn = (dataDir: string) => join(dataDir, "t3-token");

/** Null until you connect this computer. */
export async function readKey(dataDir: string): Promise<string | null> {
  const key = (await readKeyFile(fileIn(dataDir)))?.trim();
  return key && KEY.test(key) ? key : null;
}

/** Asks T3 for a new one, which takes the place of the old one. */
export async function makeKey(dataDir: string): Promise<void> {
  const output = await runT3(["auth", "session", "issue", ...SCOPES, "--ttl", "90d", "--label", "Threadquarters", "--token-only"]);
  const key = output.split("\n").at(-1)!.trim();
  if (!KEY.test(key)) throw new Error("T3 Code didn't return a key.");
  await writeKeyFile(fileIn(dataDir), key);
}
