import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import type { IncomingMessage, ServerResponse } from "node:http";
import { extname, join, sep } from "node:path";

const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".glb": "model/gltf-binary",
  ".mp3": "audio/mpeg",
  ".ttf": "font/ttf",
  ".svg": "image/svg+xml",
  ".txt": "text/plain; charset=utf-8",
};

/** What comes from another folder than the page. */
const PEOPLE = "/people/";

export interface Folders {
  page: string;
  people: string;
}

export async function serveStatic({ page, people }: Folders, request: IncomingMessage, response: ServerResponse): Promise<void> {
  const refuse = (code: number, text: string) => void response.writeHead(code, { "content-type": "text/plain" }).end(text);
  if (request.method !== "GET" && request.method !== "HEAD") return refuse(405, "Method not allowed");

  let path: string;
  try {
    path = decodeURIComponent(new URL(request.url ?? "/", "http://office").pathname);
  } catch {
    return refuse(400, "Bad path");
  }
  const [root, name] = path.startsWith(PEOPLE) ? [people, path.slice(PEOPLE.length)] : [page, path === "/" ? "index.html" : path];
  const file = join(root, name);
  if (!file.startsWith(root + sep) || file.includes("\0")) return refuse(404, "Not found");
  const info = await stat(file).catch(() => null);
  if (!info?.isFile()) return refuse(404, path === "/" ? 'The page is not built yet. Run "npm run build".' : "Not found");

  response.writeHead(200, {
    "content-type": TYPES[extname(file)] ?? "application/octet-stream",
    "content-length": info.size,
    // Vite puts a hash in the names under /assets/, so those never change.
    "cache-control": path.startsWith("/assets/") ? "public, max-age=31536000, immutable" : "no-cache",
    "x-content-type-options": "nosniff",
  });
  if (request.method === "HEAD") return void response.end();
  createReadStream(file)
    .on("error", () => response.destroy())
    .pipe(response);
}
