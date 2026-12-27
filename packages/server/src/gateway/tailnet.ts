import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { z } from "zod";
import { port } from "../config.ts";

/** This PC in your Tailscale network. */
export interface Tailnet {
  /** The office's address there, in small letters: "name.tailnet.ts.net:4180". */
  host: string;
  /** Who this PC belongs to, as they sign in to Tailscale. In small letters. */
  owner: string;
}

const LONGEST_WAIT_MS = 5_000;

const statusSchema = z.object({
  BackendState: z.literal("Running"),
  Self: z.object({ DNSName: z.string().min(1), UserID: z.number(), Tags: z.array(z.string()).nullish() }),
  User: z.record(z.string(), z.object({ LoginName: z.string().includes("@") })),
});

/** Asks Tailscale. Null when it isn't there or isn't on: then the office is for this PC only. */
export async function findTailnet(): Promise<Tailnet | null> {
  try {
    const { stdout } = await promisify(execFile)("tailscale", ["status", "--json"], { timeout: LONGEST_WAIT_MS, windowsHide: true, maxBuffer: 16 * 1024 * 1024 });
    return readTailnet(JSON.parse(stdout));
  } catch {
    return null;
  }
}

export function readTailnet(status: unknown): Tailnet | null {
  const parsed = statusSchema.safeParse(status);
  if (!parsed.success) return null;
  const { Self: self, User: users } = parsed.data;
  const owner = users[self.UserID]?.LoginName;
  // A tagged machine belongs to nobody, so there is no "you" to recognise.
  if (!owner || self.Tags?.length) return null;
  return { host: `${self.DNSName.replace(/\.$/, "")}:${port}`.toLowerCase(), owner: owner.toLowerCase() };
}
