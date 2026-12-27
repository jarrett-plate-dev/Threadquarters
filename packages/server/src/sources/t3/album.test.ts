import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Album } from "./album.ts";

const PNG = Buffer.concat([Buffer.from("\x89PNG\r\n\x1a\n", "latin1"), Buffer.alloc(20)]);

let folder: string;
const t3 = { call: vi.fn<(method: string, payload: object) => Promise<unknown>>(), download: vi.fn<(address: string) => Promise<Uint8Array>>() };
const idIn = (address: string | null) => address!.split("/").at(-1)!;

beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), "album-"));
});
afterEach(() => rm(folder, { recursive: true, force: true }));

it("shows a file that an agent named, however it wrote the path", async () => {
  const album = new Album("t3", t3, true);
  const file = join(folder, "new page (2).png");
  await writeFile(file, PNG);
  for (const path of [file, pathToFileURL(file).href, `${file} "The new page"`]) {
    const address = album.file(path, "m1");
    expect(address).toMatch(/^\/pictures\/t3\/[0-9a-f]+$/);
    expect(await album.open(idIn(address))).toEqual({ type: "image/png", bytes: PNG });
  }
});

it("reads a percent sign as an agent meant it", async () => {
  const album = new Album("t3", t3, true);
  for (const [name, written] of [["my page.png", "my%20page.png"], ["100% zoom.png", "100% zoom.png"]] as const) {
    await writeFile(join(folder, name), PNG);
    expect(await album.open(idIn(album.file(join(folder, written), "m1")))).not.toBeNull();
  }
});

it("has a new address for a picture that was taken again, so the page doesn't show the old one", () => {
  const album = new Album("t3", t3, true);
  const file = join(folder, "page.png");
  expect(album.file(file, "m2")).not.toBe(album.file(file, "m1"));
  expect(album.file(file, "m1")).toBe(album.file(file, "m1"));
});

it("shows nothing that nobody named, and nothing that only looks like a picture", async () => {
  const album = new Album("t3", t3, true);
  expect(await album.open("0123456789abcdef")).toBeNull();
  const fake = join(folder, "secret.png");
  await writeFile(fake, "password=1234");
  expect(await album.open(idIn(album.file(fake, "m1")))).toBeNull();
});

it("stays away from other files, other computers and paths that lead nowhere", () => {
  const album = new Album("t3", t3, true);
  for (const path of [join(folder, "key.txt"), "\\\\evil.example\\share\\x.png", "//evil.example/share/x.png", "file://evil.example/share/x.png", "shots/x.png", "https://evil.example/x.png", "%zz.png"])
    expect(album.file(path, "m1")).toBeNull();
  expect(new Album("t3-mac", t3, false).file(join(folder, "x.png"), "m1")).toBeNull();
});

it("asks T3 for a picture that was sent along", async () => {
  t3.call.mockResolvedValue({ relativeUrl: "/api/assets/abc/bug.png" });
  t3.download.mockResolvedValue(PNG);
  const album = new Album("t3-mac", t3, false);
  expect((await album.open(idIn(album.attachment("a1"))))?.type).toBe("image/png");
  expect(t3.call).toHaveBeenCalledWith("assets.createUrl", { resource: { _tag: "attachment", attachmentId: "a1" } });
  expect(t3.download).toHaveBeenCalledWith("/api/assets/abc/bug.png");
});
