/** Keys are kept in files in `.local`. */
import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

/** What a key is made of. Anything else would be refused by fetch, in an error that shows it on your screen. */
export const KEY = /^[\w.~+/=-]+$/;

const TRIES = 5;
const IS_BUSY = /^(EPERM|EBUSY|EACCES)$/;

/** Null when there is none yet. That it can't be read is something else, and then it throws. */
export const readKeyFile = (file: string): Promise<string | null> =>
  whenFree(() => readFile(file, "utf8")).catch((error: NodeJS.ErrnoException) => {
    if (error.code === "ENOENT") return null;
    throw error;
  });

/**
 * It replaces the old file in one go, so a crash never leaves half a key behind. On a Mac or on
 * Linux only you can read it. On Windows whoever can read the office's folder can read it too.
 */
export async function writeKeyFile(file: string, text: string): Promise<void> {
  await mkdir(dirname(file), { recursive: true });
  const draft = `${file}.${randomUUID()}.new`;
  try {
    await writeFile(draft, text, { mode: 0o600 });
    await whenFree(() => rename(draft, file));
  } catch (error) {
    await rm(draft, { force: true });
    throw error;
  }
}

/** Windows shuts a file for a moment while a virus scanner or a backup looks at it. */
async function whenFree<Result>(work: () => Promise<Result>): Promise<Result> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await work();
    } catch (error) {
      if (attempt === TRIES || !IS_BUSY.test((error as NodeJS.ErrnoException).code ?? "")) throw error;
      await sleep(attempt * 40);
    }
  }
}
