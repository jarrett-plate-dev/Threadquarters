import type { Dictation, Stenographer } from "../../talk/stenographer.ts";
import type { WayIn } from "./access.ts";
import { KeyRefusedError, openLine } from "./line.ts";
import { voiceMessageSchema, voiceStatusSchema } from "./wire.ts";

/** Loading the voice model can take a while the first time. */
const PATIENCE_MS = 45_000;
/** A second of sound. T3 takes at most two of these at a time and says when it has had one. */
const LARGEST_PIECE = 32_000;
const MOST_ON_THE_WAY = 2;

const HOW_TO_WRITE = {
  speechLanguage: "auto",
  speechTranslateToEnglish: false,
  speechCustomWords: [],
  /** "um" and "uh". */
  speechRemoveFillerWords: true,
  speechSilenceFiltering: true,
};

/**
 * Has the T3 Code on this computer write down what you say, with the voice model you picked there.
 * That model runs on this computer, so nobody on the internet gets to hear you.
 */
export class T3Stenographer implements Stenographer {
  readonly #wayIn: WayIn;

  constructor(wayIn: WayIn) {
    this.#wayIn = wayIn;
  }

  start(onHeard: (text: string) => void): Dictation {
    return new T3Dictation(this.#wayIn, onHeard);
  }
}

class T3Dictation implements Dictation {
  readonly result: Promise<string>;
  readonly #outcome = Promise.withResolvers<string>();
  readonly #onHeard: (text: string) => void;
  /** What you said while T3 wasn't ready for it yet. */
  #waiting = Buffer.alloc(0);
  #socket: WebSocket | null = null;
  #onTheWay = 0;
  #isReady = false;
  #isDoneTalking = false;
  #isOver = false;
  #patience: NodeJS.Timeout | undefined;

  constructor(wayIn: WayIn, onHeard: (text: string) => void) {
    this.#onHeard = onHeard;
    this.result = this.#outcome.promise;
    this.#open(wayIn).catch((error: unknown) => {
      this.#fail(error instanceof KeyRefusedError ? wayIn.refused : error instanceof Error ? error.message : "T3 Code didn't answer.");
    });
  }

  hear(sound: Uint8Array): void {
    if (this.#isOver || this.#isDoneTalking) return;
    this.#waiting = Buffer.concat([this.#waiting, sound]);
    this.#passOn();
  }

  finish(): void {
    if (this.#isDoneTalking) return;
    this.#isDoneTalking = true;
    this.#passOn();
  }

  drop(): void {
    this.#fail("You stopped talking to the office.");
  }

  async #open(wayIn: WayIn): Promise<void> {
    this.#waitForT3();
    const access = await wayIn.read();
    const response = await fetch(`${access.origin}/api/voice/status`, { headers: { authorization: `Bearer ${access.token}` }, signal: AbortSignal.timeout(PATIENCE_MS) });
    if (response.status === 401 || response.status === 403) throw new KeyRefusedError();
    if (!response.ok) throw new Error("This T3 Code can't write down what you say. A newer version can.");
    const status = voiceStatusSchema.parse(await response.json());
    if (!status.supported) throw new Error(status.reason);
    if (status.state === "missing-model") throw new Error("T3 Code has no voice model yet. Open its Settings, then Voice, and download one.");

    const socket = await openLine(access, "/ws/voice");
    if (this.#isOver) return socket.close();
    this.#socket = socket;
    socket.addEventListener("message", (event) => this.#receive(String(event.data)));
    socket.addEventListener("close", () => this.#fail("T3 Code stopped listening. Try again."));
    socket.send(JSON.stringify({ type: "start", options: HOW_TO_WRITE, audioEncoding: "pcm16" }));
  }

  #receive(text: string): void {
    const parsed = voiceMessageSchema.safeParse(JSON.parse(text));
    if (!parsed.success || this.#isOver) return;
    clearTimeout(this.#patience);
    const message = parsed.data;
    switch (message.type) {
      case "ready":
        this.#isReady = true;
        break;
      case "update":
        this.#onTheWay--;
        if (this.#onTheWay > 0) this.#waitForT3();
        if (message.text) this.#onHeard(message.text.committed + message.text.tentative);
        break;
      case "finished":
        this.#outcome.resolve(message.text);
        this.#end();
        return;
      case "error":
        this.#fail(message.message);
        return;
    }
    this.#passOn();
  }

  #passOn(): void {
    if (!this.#isReady || this.#isOver) return;
    while (this.#waiting.length > 0 && this.#onTheWay < MOST_ON_THE_WAY) {
      this.#socket!.send(Uint8Array.from(this.#waiting.subarray(0, LARGEST_PIECE)));
      this.#waiting = this.#waiting.subarray(LARGEST_PIECE);
      this.#onTheWay++;
      this.#waitForT3();
    }
    if (!this.#isDoneTalking || this.#waiting.length > 0) return;
    this.#isReady = false;
    this.#socket!.send(JSON.stringify({ type: "finish" }));
    this.#waitForT3();
  }

  #waitForT3(): void {
    clearTimeout(this.#patience);
    this.#patience = setTimeout(() => this.#fail("T3 Code took too long to listen. Try again."), PATIENCE_MS);
  }

  #fail(problem: string): void {
    if (this.#isOver) return;
    this.#outcome.reject(new Error(problem));
    this.#end();
  }

  #end(): void {
    this.#isOver = true;
    clearTimeout(this.#patience);
    this.#socket?.close();
  }
}
