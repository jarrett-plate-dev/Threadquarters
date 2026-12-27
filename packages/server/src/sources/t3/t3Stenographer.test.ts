import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it } from "vitest";
import { WebSocketServer } from "ws";
import type { WayIn } from "./access.ts";
import { T3Stenographer } from "./t3Stenographer.ts";

const SECOND = 32_000;
let server: Server;

/** A T3 Code that hears a word in every second of sound, and gets ready when you tell it to. */
async function listeningT3(status: object = { supported: true, state: "ready" }, answer = 200) {
  const heard: number[] = [];
  let getReady = () => {};
  const isAsked = Promise.withResolvers<void>();
  server = createServer((request, response) => {
    const about = request.url === "/api/voice/status" ? status : { ticket: "one" };
    response.writeHead(answer, { "content-type": "application/json" }).end(JSON.stringify(about));
  });
  const sockets = new WebSocketServer({ server, path: "/ws/voice" });
  sockets.on("connection", (socket) => {
    const say = (message: object) => socket.send(JSON.stringify(message));
    const words = () => heard.map((_, index) => `word${index + 1}`).join(" ");
    socket.on("message", (data, isSound) => {
      if (isSound) {
        heard.push((data as Buffer).length);
        return say({ type: "update", revision: heard.length, text: heard.length === 1 ? null : { committed: words(), tentative: "" } });
      }
      const { type } = JSON.parse(String(data)) as { type: string };
      if (type === "finish") return say({ type: "finished", text: `${words()}.` });
      getReady = () => say({ type: "ready" });
      isAsked.resolve();
    });
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const wayIn: WayIn = { refused: "Make a new key.", read: async () => ({ origin, token: "key", environmentId: "here" }) };
  return { heard, isAsked: isAsked.promise, getReady: () => getReady(), stenographer: new T3Stenographer(wayIn), stop: () => sockets.clients.forEach((client) => client.terminate()) };
}

afterEach(() => {
  server.closeAllConnections();
  server.close();
});

describe("writing down what you say", () => {
  it("shows the words while you talk, and all of them at the end", async () => {
    const t3 = await listeningT3();
    const shown: string[] = [];
    const dictation = t3.stenographer.start((text) => shown.push(text));
    await t3.isAsked;
    t3.getReady();
    for (let second = 0; second < 3; second++) dictation.hear(new Uint8Array(SECOND));
    dictation.finish();
    expect(await dictation.result).toBe("word1 word2 word3.");
    expect(shown).toEqual(["word1 word2", "word1 word2 word3"]);
  });

  it("keeps what you say while the voice model still loads", async () => {
    const t3 = await listeningT3();
    const dictation = t3.stenographer.start(() => {});
    dictation.hear(new Uint8Array(SECOND * 2.5));
    dictation.finish();
    await t3.isAsked;
    expect(t3.heard).toEqual([]);
    t3.getReady();
    expect(await dictation.result).toBe("word1 word2 word3.");
    expect(t3.heard).toEqual([SECOND, SECOND, SECOND / 2]);
  });

  it("says what is missing", async () => {
    const without = await listeningT3({ supported: true, state: "missing-model" });
    await expect(without.stenographer.start(() => {}).result).rejects.toThrow("no voice model yet");
  });

  it("says when the key ran out", async () => {
    const closed = await listeningT3({}, 401);
    await expect(closed.stenographer.start(() => {}).result).rejects.toThrow("Make a new key.");
  });

  it("says when it breaks off", async () => {
    const t3 = await listeningT3();
    const dictation = t3.stenographer.start(() => {});
    await t3.isAsked;
    t3.stop();
    await expect(dictation.result).rejects.toThrow("stopped listening");
  });

  it("forgets it when you change your mind", async () => {
    const t3 = await listeningT3();
    const dictation = t3.stenographer.start(() => {});
    dictation.drop();
    dictation.hear(new Uint8Array(SECOND));
    await expect(dictation.result).rejects.toThrow();
    expect(t3.heard).toEqual([]);
  });
});
