import { PICTURES_PATH } from "@office/core";
import type { IncomingMessage, ServerResponse } from "node:http";
import type { Roster } from "../agents/roster.ts";

export const isForPicture = ({ url }: IncomingMessage): boolean => url?.startsWith(PICTURES_PATH) ?? false;

/** Shows the page a picture from a conversation. It can only name one that somebody showed, never a file. */
export async function servePicture(roster: Roster, { method, url }: IncomingMessage, response: ServerResponse): Promise<void> {
  const refuse = (code: number, text: string) => void response.writeHead(code, { "content-type": "text/plain" }).end(text);
  if (method !== "GET") return refuse(405, "Method not allowed");
  const [source, id, ...rest] = partsOf(url!.slice(PICTURES_PATH.length));
  if (!source || !id || rest.length > 0) return refuse(404, "Not found");
  const picture = await roster.source(source)?.picture(id).catch(() => null);
  if (!picture) return refuse(404, "Not found");
  response
    .writeHead(200, {
      "content-type": picture.type,
      "content-length": picture.bytes.byteLength,
      // The next picture may well have the same path.
      "cache-control": "private, no-cache",
      "x-content-type-options": "nosniff",
      "content-security-policy": "default-src 'none'; sandbox",
      // So no website you visit can show it.
      "cross-origin-resource-policy": "same-origin",
    })
    .end(picture.bytes);
}

function partsOf(path: string): string[] {
  try {
    return path.split("/").map(decodeURIComponent);
  } catch {
    return [];
  }
}
