import type { T3Access } from "./access.ts";
import { ORCHESTRATION_PROTOCOL } from "./wire.ts";

const PATIENCE_MS = 10_000;

/** The office has no key, or one that T3 doesn't take. Only a new one helps. */
export class KeyRefusedError extends Error {}

/** Opens one of T3's sockets. Each needs a ticket of its own, and the office's key gets it. */
export async function openLine({ origin, token }: Pick<T3Access, "origin" | "token">, path: "/ws" | "/ws/voice"): Promise<WebSocket> {
  const response = await fetch(`${origin}/api/auth/websocket-ticket`, {
    method: "POST",
    headers: { authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(PATIENCE_MS),
  });
  if (response.status === 401 || response.status === 403) throw new KeyRefusedError();
  if (!response.ok) throw new Error(`T3 Code answered ${response.status}.`);
  const { ticket } = (await response.json()) as { ticket: string };

  const url = new URL(path, origin.replace(/^http/, "ws"));
  url.searchParams.set("orchestrationProtocol", ORCHESTRATION_PROTOCOL);
  url.searchParams.set("wsTicket", ticket);
  const socket = new WebSocket(url);
  const timeout = setTimeout(() => socket.close(), PATIENCE_MS);
  try {
    await new Promise<void>((resolve, reject) => {
      const refused = () => reject(new Error("T3 Code closed the connection."));
      socket.addEventListener("open", () => resolve(), { once: true });
      socket.addEventListener("error", refused, { once: true });
      socket.addEventListener("close", refused, { once: true });
    });
  } finally {
    clearTimeout(timeout);
  }
  return socket;
}
