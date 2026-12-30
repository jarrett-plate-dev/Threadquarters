/** Other people than the ones that come with the project: as a zip in its folder, or already unzipped. The office does without. */
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, statSync } from "node:fs";
import { join } from "node:path";

/** The folder the office takes them from, see packages/server/src/config.ts, and the name of the zip. */
export const PEOPLE = "threadquarters-people";

/** Whether there are any. A zip that is newer than who is there replaces them. */
export function bringInPeople(root) {
  const zip = join(root, `${PEOPLE}.zip`);
  const folder = join(root, PEOPLE);
  const you = join(folder, "you.glb");
  const isNews = existsSync(zip) && !(existsSync(you) && statSync(you).mtimeMs >= statSync(zip).mtimeMs);
  if (isNews) unzip(zip, folder);
  return existsSync(you);
}

/** With what the computer has. Files get today's date, or the zip would look newer the next time as well. */
function unzip(zip, folder) {
  mkdirSync(folder, { recursive: true });
  const windowsTar = join(process.env["SystemRoot"] ?? "C:\\Windows", "System32", "tar.exe");
  const tools = process.platform === "win32" ? [[windowsTar, "-xmf", zip, "-C", folder]] : [["unzip", "-oqDD", zip, "-d", folder], ["tar", "-xmf", zip, "-C", folder]];
  const isDone = tools.some(([tool, ...args]) => spawnSync(tool, args, { stdio: "ignore" }).status === 0);
  if (isDone) console.log(`Unzipped ${PEOPLE}.zip.`);
  else console.error(`${PEOPLE}.zip couldn't be unzipped here. Unzip it yourself.`);
}
