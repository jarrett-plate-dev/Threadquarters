import type { RecorderOptions } from "./recorder.ts";
import recorderUrl from "./recorder.ts?worker&url";

const PIECES_A_SECOND = 10;
/** You press the button while the end of your last word is still on its way. */
const LAST_WORD_MS = 300;
/** Ordinary talking comes to about this much. */
const TALKING = 0.12;

const PROBLEMS: Record<string, string> = {
  NotAllowedError: "Your browser keeps the microphone from the office. Allow it beside the address, and try again.",
  NotFoundError: "There is no microphone on this device.",
  NotReadableError: "Another program has the microphone right now.",
};

interface Listeners {
  /** 16 bits, one channel. */
  sound: (piece: Int16Array<ArrayBuffer>) => void;
  /** From 0 to 1. */
  loudness: (loudness: number) => void;
  /** Somebody pulled the plug. */
  lost: () => void;
}

/** Your microphone, for one time that you talk. */
export class Microphone {
  /** Browsers only have one for a page that came over a safe line. */
  static readonly isPossible = "mediaDevices" in navigator && "AudioWorkletNode" in window;
  readonly #rate: number;
  readonly #on: Listeners;
  #context: AudioContext | null = null;
  #stream: MediaStream | null = null;
  #isClosed = false;

  /** `rate` is how many samples a second you want. */
  constructor(rate: number, on: Listeners) {
    this.#rate = rate;
    this.#on = on;
  }

  /** Only from a click or a key. The browser asks you first. Fails with words you can show. */
  async open(): Promise<void> {
    const context = (this.#context = new AudioContext());
    const loaded = context.audioWorklet.addModule(recorderUrl);
    try {
      this.#stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    } catch (error) {
      loaded.catch(() => {});
      throw new Error(PROBLEMS[(error as Error).name] ?? "The microphone doesn't start.");
    }
    await loaded;
    await context.resume();
    if (this.#isClosed) return this.#letGo();

    const processorOptions: RecorderOptions = { rate: this.#rate, pieceLength: this.#rate / PIECES_A_SECOND };
    const recorder = new AudioWorkletNode(context, "recorder", { processorOptions });
    recorder.port.onmessage = ({ data }: MessageEvent<Int16Array<ArrayBuffer>>) => {
      this.#on.loudness(loudnessOf(data));
      this.#on.sound(data);
    };
    this.#stream.getAudioTracks()[0]?.addEventListener("ended", this.#on.lost);
    // What comes out of the recorder is silence, but without a way out it wouldn't run.
    context.createMediaStreamSource(this.#stream).connect(recorder).connect(context.destination);
  }

  /** Until your last word is in. */
  async finish(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, LAST_WORD_MS));
    this.close();
  }

  close(): void {
    this.#isClosed = true;
    this.#letGo();
  }

  /** Also takes the browser's red dot away. */
  #letGo(): void {
    for (const track of this.#stream?.getTracks() ?? []) track.stop();
    this.#stream = null;
    void this.#context?.close();
    this.#context = null;
  }
}

function loudnessOf(piece: Int16Array): number {
  const power = piece.reduce((sum, sample) => sum + (sample / 0x8000) ** 2, 0) / piece.length;
  return Math.min(1, Math.sqrt(power) / TALKING);
}
