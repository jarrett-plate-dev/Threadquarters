/**
 * Runs before the office opens, so a fresh copy needs nothing but `npm start`. Checks Node, fetches the packages,
 * and unzips people of your own, if you have any. Not TypeScript: an old Node has to be able to say that it is too old.
 */
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, statSync, utimesSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { bringInPeople } from "./people.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");

checkNode();
fetchPackages();
bringInPeople(root);

function checkNode() {
  const { engines } = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
  const wanted = parseInt(engines.node.replace(">=", ""));
  if (parseInt(process.versions.node) >= wanted) return;
  stop(`Threadquarters needs Node ${wanted} or newer, and this is Node ${process.versions.node}.
Get a newer one at https://nodejs.org, open a new terminal, and try again.`);
}

/** The first time, and after an update that brought other packages. */
function fetchPackages() {
  const wanted = join(root, "package-lock.json");
  /** npm writes this one when it is done. */
  const fetched = join(root, "node_modules", ".package-lock.json");
  if (existsSync(fetched) && statSync(fetched).mtimeMs >= statSync(wanted).mtimeMs) return;
  console.log("Fetching what the office is made with. That happens once, and again after some updates.\n");
  const { status } = spawnSync("npm ci --no-audit --no-fund", { cwd: root, shell: true, stdio: "inherit" });
  if (status !== 0) stop("The packages couldn't be fetched. What npm said is above. Are you online?");
  const now = new Date();
  utimesSync(fetched, now, now);
}

function stop(why) {
  console.error(`\n${why}\n`);
  process.exit(1);
}
