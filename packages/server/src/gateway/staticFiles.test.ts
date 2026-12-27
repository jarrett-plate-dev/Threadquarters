import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createServer, request, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, it } from "vitest";
import { serveStatic } from "./staticFiles.ts";

let place: string;
let server: Server;

beforeEach(async () => {
  place = mkdtempSync(join(tmpdir(), "office-files-"));
  for (const folder of ["page", "people"]) mkdirSync(join(place, folder));
  writeFileSync(join(place, "page", "index.html"), "the page");
  writeFileSync(join(place, "people", "you.glb"), "you");
  writeFileSync(join(place, "key"), "secret");
  server = createServer((asked, response) => void serveStatic({ page: join(place, "page"), people: join(place, "people") }, asked, response));
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
});
afterEach(() => {
  server.close();
  rmSync(place, { recursive: true });
});

/** Not with fetch(), which tidies up a path like /../key before it leaves. */
const get = (path: string) =>
  new Promise<string>((resolve, reject) => {
    request({ host: "127.0.0.1", port: (server.address() as AddressInfo).port, path }, (response) => {
      let text = "";
      response.on("data", (part) => (text += part)).on("end", () => resolve(`${response.statusCode} ${text}`));
    }).on("error", reject).end();
  });

it("serves the page, and the people from their own folder", async () => {
  expect(await get("/")).toBe("200 the page");
  expect(await get("/people/you.glb")).toBe("200 you");
  expect(await get("/you.glb")).toBe("404 Not found");
});

it("never leaves either folder", async () => {
  for (const path of ["/../key", "/%2e%2e/key", "/..%5ckey", "/people/../key", "/people/%2e%2e/key", "/people/..%5ckey", "/people/", "/people/%2e%2e/page/index.html"])
    expect(await get(path)).toBe("404 Not found");
});
