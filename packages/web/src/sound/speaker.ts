import { SOUNDS, type Play, type SoundName } from "./sounds.ts";

const LOUDNESS = 0.9;

/** Plays the sounds. Silent until you touch the page, because browsers insist on that. */
export class Speaker {
  readonly #context = new AudioContext();
  readonly #volume = this.#context.createGain();
  readonly #recordings = new Map<SoundName, AudioBuffer[]>();

  constructor() {
    this.#volume.connect(this.#context.destination);
    for (const name of Object.keys(SOUNDS) as SoundName[]) {
      this.#load(name).catch((error: unknown) => console.warn(`No sound for "${name}".`, error));
    }
    for (const touch of ["pointerdown", "keydown"]) window.addEventListener(touch, () => void this.#context.resume(), { once: true });
  }

  set muted(muted: boolean) {
    this.#volume.gain.value = muted ? 0 : LOUDNESS;
  }

  readonly play: Play = (name, { volume = 1, side = 0 } = {}) => {
    const versions = this.#recordings.get(name);
    // Sounds asked for before the first touch would all come at once afterwards.
    if (!versions || this.#context.state !== "running") return;
    const source = new AudioBufferSourceNode(this.#context, { buffer: versions[Math.floor(Math.random() * versions.length)]! });
    source
      .connect(new GainNode(this.#context, { gain: volume }))
      .connect(new StereoPannerNode(this.#context, { pan: side }))
      .connect(this.#volume);
    source.start();
  };

  async #load(name: SoundName): Promise<void> {
    const versions = Array.from({ length: SOUNDS[name] }, async (_, index) => {
      const response = await fetch(`/sounds/${name}-${index + 1}.mp3`);
      if (!response.ok) throw new Error(`${response.url} answered ${response.status}`);
      return this.#context.decodeAudioData(await response.arrayBuffer());
    });
    this.#recordings.set(name, await Promise.all(versions));
  }
}
