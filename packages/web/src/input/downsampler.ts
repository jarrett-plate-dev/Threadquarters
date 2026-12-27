const LOUDEST = 0x7fff;

/** Turns sound at the device's own rate into 16-bit pieces at a lower one. */
export class Downsampler {
  /** How many samples of the device go into one of ours. */
  readonly #step: number;
  readonly #pieceLength: number;
  #piece: Int16Array<ArrayBuffer>;
  #filled = 0;
  #sum = 0;
  #count = 0;
  #position = 0;

  constructor(from: number, to: number, pieceLength: number) {
    this.#step = from / to;
    this.#pieceLength = pieceLength;
    this.#piece = new Int16Array(pieceLength);
  }

  /** Gives back the pieces that are full now, usually none or one. */
  feed(samples: Float32Array): Int16Array<ArrayBuffer>[] {
    const full: Int16Array<ArrayBuffer>[] = [];
    for (const sample of samples) {
      this.#sum += sample;
      this.#count++;
      this.#position++;
      if (this.#position < this.#step) continue;
      const average = Math.max(-1, Math.min(1, this.#sum / this.#count));
      this.#sum = this.#count = 0;
      // More than once for a device that is slower than we want.
      for (; this.#position >= this.#step; this.#position -= this.#step) {
        this.#piece[this.#filled++] = Math.round(average * LOUDEST);
        if (this.#filled < this.#pieceLength) continue;
        full.push(this.#piece);
        this.#piece = new Int16Array(this.#pieceLength);
        this.#filled = 0;
      }
    }
    return full;
  }
}
