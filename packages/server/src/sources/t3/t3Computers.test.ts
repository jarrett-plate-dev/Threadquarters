import { chmod, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { KeyRefusedError } from "./line.ts";
import { OtherComputers } from "./otherComputers.ts";
import { runT3 } from "./t3Cli.ts";
import { T3Computers } from "./t3Computers.ts";

let folder: string;
let dataDir: string;

beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), "office-"));
  dataDir = join(folder, ".local");
  // Never the T3 Code that is really on this computer.
  vi.stubEnv("T3CODE_HOME", folder);
});
afterEach(async () => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  await rm(folder, { recursive: true, force: true });
});

/** A stand-in for T3's command line. It writes down what it was asked and prints a key. */
async function installT3(key: string, last: { windows: string; others: string } = { windows: "", others: "" }): Promise<void> {
  const bin = join(folder, "bin");
  await mkdir(bin, { recursive: true });
  await writeFile(join(bin, "t3.cmd"), `@echo off\r\necho %* >> "%~dp0asked.txt"\r\necho Here you are:\r\necho ${key}\r\n${last.windows}\r\n`);
  await writeFile(join(bin, "t3"), `#!/bin/sh\necho "$@" >> "$(dirname "$0")/asked.txt"\necho "Here you are:"\necho ${key}\n${last.others}\n`);
  await chmod(join(bin, "t3"), 0o755);
}
const whatWasAsked = async () => (await readFile(join(folder, "bin", "asked.txt"), "utf8")).trim().split("\n");
const computersFile = () => join(dataDir, "computers.json");

const idsOf = async (computers: T3Computers) => (await computers.all()).map(({ source }) => source.id);

describe("T3 Code on your computers", () => {
  it("isn't connected on the first day", async () => {
    expect(await idsOf(new T3Computers(dataDir))).toEqual([]);
  });

  it("lets the office in with a key that can only read and steer threads, and remembers it", async () => {
    await installT3("a-key");
    const computers = new T3Computers(dataDir);
    const tool = await computers.connectHere();
    expect(tool.source.id).toBe(computers.guide.here.source);
    expect(await readFile(join(dataDir, "t3-token"), "utf8")).toBe("a-key");
    const [asked] = await whatWasAsked();
    expect(asked!.match(/(?<=--scope )\S+/g)).toEqual(["orchestration:read", "orchestration:operate"]);
    expect(asked).toContain("--ttl 90d");
    expect(await idsOf(new T3Computers(dataDir))).toEqual([tool.source.id]);
  });

  it("gets a new key for the same team when you connect again", async () => {
    const computers = new T3Computers(dataDir);
    await installT3("first");
    const tool = await computers.connectHere();
    await installT3("second");
    expect(await computers.connectHere()).toBe(tool);
    expect(await readFile(join(dataDir, "t3-token"), "utf8")).toBe("second");
  });

  it("makes one key when you click twice", async () => {
    await installT3("a-key");
    const computers = new T3Computers(dataDir);
    const [one, two] = await Promise.all([computers.connectHere(), computers.connectHere()]);
    expect(one).toBe(two);
    expect(await whatWasAsked()).toHaveLength(1);
  });

  it("never shows a key in what went wrong", async () => {
    await installT3("a-key", { windows: "exit /b 1", others: "exit 1" });
    await expect(new T3Computers(dataDir).connectHere()).rejects.toThrow(/^T3 Code stopped with code 1\.$/);
  });

  it("takes nothing for a key that can't be one", async () => {
    await installT3("Please sign in first.");
    const computers = new T3Computers(dataDir);
    await expect(computers.connectHere()).rejects.toThrow("T3 Code didn't return a key.");
    expect(await idsOf(computers)).toEqual([]);
  });

  it("doesn't wait forever for T3", async () => {
    await installT3("a-key", { windows: "ping -n 20 127.0.0.1 > nul", others: "sleep 20" });
    await expect(runT3(["anything"], 300)).rejects.toThrow("T3 Code didn't answer in time.");
  });

  it("says what to do when T3 isn't there, and stays unconnected", async () => {
    const computers = new T3Computers(dataDir);
    await expect(computers.connectHere()).rejects.toThrow(/Open its app once/);
    expect(await idsOf(computers)).toEqual([]);
  });

  it("stands beside the other computers you connected, this one first", async () => {
    await installT3("a-key");
    const computers = new T3Computers(dataDir);
    await mkdir(dataDir, { recursive: true });
    await writeFile(computersFile(), JSON.stringify([{ id: "t3-attic", place: "Attic", origin: "https://attic.example", token: "x" }]));
    expect(await idsOf(computers)).toEqual(["t3-attic"]);
    await computers.connectHere();
    expect(await idsOf(computers)).toEqual([computers.guide.here.source, "t3-attic"]);
  });

  it("keeps the name in the log that this computer always had", () => {
    expect(new T3Computers(dataDir).guide.here.source).toBe("t3");
  });
});

describe("another computer", () => {
  let servers: Server[];
  let keys: number;
  const saved = async () => (JSON.parse(await readFile(computersFile(), "utf8")) as { id: string; token: string }[]).map(({ id, token }) => `${id} ${token}`);

  /** A stand-in for the T3 Code over there. Gives you the link it would make. */
  async function startT3(environmentId: string): Promise<string> {
    const server = createServer(({ url }, response) =>
      response.setHeader("content-type", "application/json").end(JSON.stringify(url === "/oauth/token" ? { access_token: `key-${++keys}` } : { environmentId })),
    );
    servers.push(server);
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    return `http://127.0.0.1:${(server.address() as AddressInfo).port}/pair#token=ONCE`;
  }

  beforeEach(() => {
    servers = [];
    keys = 0;
  });
  afterEach(() => servers.forEach((server) => server.close()));

  it("is remembered, and keeps its place when it gets a new key", async () => {
    const computers = new T3Computers(dataDir);
    const [attic, mac] = [await startT3("attic"), await startT3("mac")];
    await computers.connect("Attic", attic);
    await computers.connect("Mac", mac);
    await computers.connect("Attic", attic);
    expect(await saved()).toEqual(["t3-attic key-3", "t3-mac key-2"]);
    expect((await readdir(dataDir)).filter((name) => name.endsWith(".new"))).toEqual([]);
  });

  it("isn't forgotten when you connect two at once", async () => {
    const computers = new T3Computers(dataDir);
    await Promise.all([computers.connect("Attic", await startT3("attic")), computers.connect("Mac", await startT3("mac"))]);
    expect((await saved()).map((line) => line.split(" ")[0]).sort()).toEqual(["t3-attic", "t3-mac"]);
  });

  it("never takes the name of one that is only asleep", async () => {
    await mkdir(dataDir, { recursive: true });
    await writeFile(computersFile(), JSON.stringify([{ id: "t3-mac", place: "Mac", origin: "https://mac.example", token: "old" }]));
    await expect(new T3Computers(dataDir).connect("Mac", await startT3("another"))).rejects.toThrow("There is another computer called Mac already.");
    expect(await saved()).toEqual(["t3-mac old"]);
    // The code in the link still works.
    expect(keys).toBe(0);
  });

  it("is known by its address when it was connected before the office wrote down more", async () => {
    await mkdir(dataDir, { recursive: true });
    await writeFile(computersFile(), JSON.stringify([{ id: "t3-mac", place: "Mac", origin: "https://127.0.0.1", token: "old" }]));
    await new T3Computers(dataDir).connect("Mac", await startT3("mac"));
    expect(await saved()).toEqual(["t3-mac key-1"]);
  });

  it("comes in once, whatever you call it", async () => {
    const computers = new T3Computers(dataDir);
    const link = await startT3("mac");
    await computers.connect("Mac", link);
    await expect(computers.connect("Laptop", link)).rejects.toThrow("It is called Mac.");
  });

  it("isn't lost when the entry of another one is broken", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    await mkdir(dataDir, { recursive: true });
    const text = JSON.stringify([{ id: "t3-attic" }, { id: "t3-mac", place: "Mac", origin: "https://mac.example", token: "old" }]);
    await writeFile(computersFile(), text);
    const computers = new T3Computers(dataDir);
    expect(await idsOf(computers)).toEqual(["t3-mac"]);
    await computers.connect("Attic", await startT3("attic"));
    expect(await saved()).toEqual(["t3-mac old", "t3-attic key-1"]);
    expect(await readFile(`${computersFile()}.broken`, "utf8")).toBe(text);
  });

  it("isn't forgotten because the list of them can't be read right now", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    // A folder can't be read like a file, whoever you are.
    await mkdir(computersFile(), { recursive: true });
    const computers = new T3Computers(dataDir);
    expect(await idsOf(computers)).toEqual([]);
    await expect(computers.connect("Attic", await startT3("attic"))).rejects.toThrow();
    await expect(new OtherComputers(computersFile()).wayTo({ id: "t3-mac", place: "Mac" }).read()).rejects.not.toThrow(KeyRefusedError);
  });

  it.each(["not json", '[{"id":"t3-attic"'])("starts over when the list of them is broken: %s", async (text) => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    await mkdir(dataDir, { recursive: true });
    await writeFile(computersFile(), text);
    expect(await idsOf(new T3Computers(dataDir))).toEqual([]);
    expect(console.error).toHaveBeenCalledOnce();
  });

  it("needs connecting again when its key is gone", async () => {
    const wayIn = new OtherComputers(computersFile()).wayTo({ id: "t3-attic", place: "Attic" });
    await expect(wayIn.read()).rejects.toThrow(KeyRefusedError);
    expect(wayIn.refused).toContain("Attic");
  });
});
