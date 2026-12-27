import { pictureAddress } from "@office/core";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { DatabaseSync } from "node:sqlite";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Roster } from "../agents/roster.ts";
import { OfficeLog } from "../log/officeLog.ts";
import { FakeSource } from "../testing/fakes.ts";
import { isForPicture, servePicture } from "./pictures.ts";

let server: Server;
let source: FakeSource;
let buero: FakeSource;
const get = (path: string, init?: RequestInit) => fetch(`http://127.0.0.1:${(server.address() as AddressInfo).port}${path}`, init);

beforeEach(async () => {
  source = new FakeSource("t3");
  const roster = new Roster(new OfficeLog(new DatabaseSync(":memory:")));
  roster.follow(source, "left");
  buero = new FakeSource("t3-büro");
  roster.follow(buero, "right");
  server = createServer((request, response) => {
    if (isForPicture(request)) void servePicture(roster, request, response);
    else response.writeHead(204).end();
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
});
afterEach(() => server.close());

it("hands out a picture so that nothing in it can run and no other website can show it", async () => {
  vi.spyOn(source, "picture").mockImplementation(async (id) => (id === "one" ? { type: "image/png", bytes: Uint8Array.of(1, 2, 3) } : null));
  const response = await get("/pictures/t3/one");
  expect([response.status, response.headers.get("content-type"), (await response.arrayBuffer()).byteLength]).toEqual([200, "image/png", 3]);
  expect(response.headers.get("content-security-policy")).toContain("sandbox");
  expect(response.headers.get("cross-origin-resource-policy")).toBe("same-origin");
  expect(response.headers.get("x-content-type-options")).toBe("nosniff");
});

it("finds a team whose name has more than plain letters in it", async () => {
  const ask = vi.spyOn(buero, "picture").mockResolvedValue({ type: "image/png", bytes: Uint8Array.of(1) });
  expect((await get(pictureAddress("t3-büro", "one"))).status).toBe(200);
  expect(ask).toHaveBeenCalledWith("one");
});

it("has nothing else", async () => {
  const ask = vi.spyOn(source, "picture").mockRejectedValue(new Error("Gone."));
  const codes = await Promise.all(["/pictures/", "/pictures/t3", "/pictures/t3/a/b", "/pictures/nobody/one", "/pictures/t3/%zz", "/pictures/t3/gone"].map(async (path) => (await get(path)).status));
  expect(codes).toEqual([404, 404, 404, 404, 404, 404]);
  expect(ask).toHaveBeenCalledOnce();
  expect((await get("/pictures/t3/one", { method: "POST" })).status).toBe(405);
  expect((await get("/index.html")).status).toBe(204);
});
