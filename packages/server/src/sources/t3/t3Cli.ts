import { spawn, type ChildProcess } from "node:child_process";
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const LIMIT_MS = 60_000;

/** Where T3 Code keeps its things on this computer. */
export const t3Home = () => process.env["T3CODE_HOME"] ?? join(homedir(), ".t3");

/**
 * Runs T3's command line on this computer and returns what it printed. On Windows that goes
 * through a shell, so never pass on anything the user typed.
 */
export async function runT3(args: string[], limit = LIMIT_MS): Promise<string> {
  const windows = process.platform === "win32";
  const cli = join(t3Home(), "bin", windows ? "t3.cmd" : "t3");
  // T3's app writes that file each time it opens.
  if (!existsSync(cli)) throw new Error("Can't find T3 Code on this computer. Open its app once, then try again.");
  return new Promise((resolve, reject) => {
    const child = windows
      ? spawn(`"${cli}" ${args.join(" ")}`, { shell: true, windowsHide: true, stdio: ["ignore", "pipe", "pipe"] })
      : spawn(cli, args, { stdio: ["ignore", "pipe", "pipe"] });
    let output = "";
    let problem = "";
    child.stdout.setEncoding("utf8").on("data", (text: string) => (output += text));
    child.stderr.setEncoding("utf8").on("data", (text: string) => (problem += text));
    const patience = setTimeout(() => {
      reject(new Error("T3 Code didn't answer in time."));
      stop(child);
    }, limit);
    child.on("error", reject);
    child.on("close", (code) => {
      clearTimeout(patience);
      if (code === 0) resolve(output.trim());
      // What it printed can be a key, and an error ends up on your screen and in the log.
      else reject(new Error(problem.trim() || `T3 Code stopped with code ${code}.`));
    });
  });
}

/** On Windows that takes the shell and everything it started. */
function stop(child: ChildProcess): void {
  if (process.platform === "win32") spawn("taskkill", ["/PID", String(child.pid), "/T", "/F"], { windowsHide: true, stdio: "ignore" }).on("error", () => {});
  else child.kill();
}
