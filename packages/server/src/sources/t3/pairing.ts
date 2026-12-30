import { z } from "zod";
import { KEY } from "./keyFile.ts";

const PATIENCE_MS = 10_000;
const ACCESS_TOKEN = "urn:ietf:params:oauth:token-type:access_token";

const keySchema = z.object({ access_token: z.string().regex(KEY) });

export interface PairingLink {
  origin: string;
  code: string;
}

/** Reads what `t3 pair` prints: the link itself, or the one that opens T3's app. */
export function readPairingLink(text: string): PairingLink {
  try {
    const link = new URL(text.trim());
    const inner = link.searchParams.get("pairingUrl");
    if (inner !== null) return readPairingLink(inner);
    const code = new URLSearchParams(link.hash.slice(1)).get("token");
    if (code && /^https?:$/.test(link.protocol)) return { origin: link.origin, code };
  } catch {
    // Not a link at all. Same answer.
  }
  throw new Error('That isn\'t a pairing link. "t3 pair" prints one that ends in /pair#token= and a code.');
}

export const noAnswerFrom = (origin: string): string => `${new URL(origin).host} doesn't answer. Is that computer awake, and does Tailscale let this one in?`;

/** Trades the code, which works once and only for minutes, for a key that lasts a month. */
export async function redeem({ origin, code }: PairingLink): Promise<string> {
  const response = await fetch(`${origin}/oauth/token`, {
    method: "POST",
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:token-exchange",
      subject_token: code,
      subject_token_type: "urn:t3:params:oauth:token-type:environment-bootstrap",
      requested_token_type: ACCESS_TOKEN,
      client_label: "Threadquarters",
    }),
    signal: AbortSignal.timeout(PATIENCE_MS),
  }).catch(() => {
    throw new Error(noAnswerFrom(origin));
  });
  if (response.status === 401) throw new Error("That code was used already or has run out. Make a new one.");
  if (!response.ok) throw new Error(`T3 Code answered ${response.status}.`);
  const answer = keySchema.safeParse(await response.json().catch(() => null));
  if (!answer.success) throw new Error("T3 Code didn't return a key.");
  return answer.data.access_token;
}
