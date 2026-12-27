/** Runs beside the page, where a browser hands out the sound of a microphone. Loaded by microphone.ts. */
import { Downsampler } from "./downsampler.ts";

/** What the browser has there. TypeScript only knows the page. */
declare const sampleRate: number;
declare const registerProcessor: (name: string, processor: new (options: { processorOptions: RecorderOptions }) => object) => void;
declare const AudioWorkletProcessor: new () => { readonly port: MessagePort };

export interface RecorderOptions {
  /** Samples a second. */
  rate: number;
  /** In samples. */
  pieceLength: number;
}

class Recorder extends AudioWorkletProcessor {
  readonly #downsampler: Downsampler;

  constructor({ processorOptions: { rate, pieceLength } }: { processorOptions: RecorderOptions }) {
    super();
    this.#downsampler = new Downsampler(sampleRate, rate, pieceLength);
  }

  process([microphone]: Float32Array[][]): boolean {
    const samples = microphone?.[0];
    if (samples) for (const piece of this.#downsampler.feed(samples)) this.port.postMessage(piece, [piece.buffer]);
    return true;
  }
}

registerProcessor("recorder", Recorder);
