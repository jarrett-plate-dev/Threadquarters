import type { Station } from "@office/core";

/** "silent" is a station that doesn't come through. */
export type Reception = "off" | "tuning" | "playing" | "silent";

const LONGEST_TUNING_MS = 15_000;
/** When a station drops out, the radio looks for it again a few times. */
const TRY_AGAIN_MS = 3_000;
const MOST_TRIES = 5;

/** Full sound this close to it, and never quite gone at the other end of the room. */
const RIGHT_BESIDE = 2.5;
const FAR_AWAY = 14;
const LEAST = 0.3;

/** It makes way for somebody who needs you. */
const HUSHED = 0.15;
const HUSH_MS = 4_000;

/** The radio in the room: one station at a time, louder the closer you are. */
export class Radio {
  readonly #audio = new Audio();
  readonly #onChange: (reception: Reception) => void;
  #station: Station | null = null;
  #hasPlayed = false;
  #tries = 0;
  #next: ReturnType<typeof setTimeout> | undefined;
  #louderAgain: ReturnType<typeof setTimeout> | undefined;
  #volume = 1;
  #nearness = 1;
  #isHushed = false;

  constructor(onChange: (reception: Reception) => void) {
    this.#onChange = onChange;
    this.#audio.addEventListener("playing", () => this.#comesThrough());
    for (const trouble of ["error", "ended"]) this.#audio.addEventListener(trouble, () => this.#dropsOut());
    this.#audio.addEventListener("waiting", () => this.#waitForIt());
  }

  /** False on an iPhone, where only the buttons on its side do that. */
  static get canSetVolume(): boolean {
    const audio = new Audio();
    audio.volume = 0.5;
    return audio.volume === 0.5;
  }

  /** Only from a click or a key: browsers don't let a page make sound by itself. */
  play(station: Station): void {
    this.#station = station;
    this.#hasPlayed = false;
    this.#tries = 0;
    this.#tuneIn();
  }

  stop(): void {
    this.#station = null;
    clearTimeout(this.#next);
    this.#audio.removeAttribute("src");
    this.#audio.load();
    this.#onChange("off");
  }

  set muted(muted: boolean) {
    this.#audio.muted = muted;
  }

  /** From 0 to 1, as you set it. */
  set volume(volume: number) {
    this.#volume = volume;
    this.#setLoudness();
  }

  /** How many metres away you are. */
  listenFrom(metres: number): void {
    const away = Math.min(1, Math.max(0, metres - RIGHT_BESIDE) / (FAR_AWAY - RIGHT_BESIDE));
    const nearness = Math.round((1 - away * (1 - LEAST)) * 50) / 50;
    if (nearness === this.#nearness) return;
    this.#nearness = nearness;
    this.#setLoudness();
  }

  /** Quieter for a moment. */
  hush(): void {
    this.#isHushed = true;
    this.#setLoudness();
    clearTimeout(this.#louderAgain);
    this.#louderAgain = setTimeout(() => {
      this.#isHushed = false;
      this.#setLoudness();
    }, HUSH_MS);
  }

  #setLoudness(): void {
    this.#audio.volume = this.#volume * this.#nearness * (this.#isHushed ? HUSHED : 1);
  }

  #tuneIn(): void {
    if (!this.#station) return;
    this.#audio.src = this.#station.stream;
    this.#waitForIt();
    // What goes wrong comes in as an event as well.
    this.#audio.play().catch(() => {});
  }

  #waitForIt(): void {
    if (!this.#station) return;
    this.#onChange("tuning");
    clearTimeout(this.#next);
    this.#next = setTimeout(() => this.#dropsOut(), LONGEST_TUNING_MS);
  }

  #comesThrough(): void {
    clearTimeout(this.#next);
    this.#hasPlayed = true;
    this.#tries = 0;
    this.#onChange("playing");
  }

  #dropsOut(): void {
    if (!this.#station) return;
    clearTimeout(this.#next);
    if (this.#hasPlayed && ++this.#tries <= MOST_TRIES) {
      this.#onChange("tuning");
      this.#next = setTimeout(() => this.#tuneIn(), TRY_AGAIN_MS);
    } else {
      this.stop();
      this.#onChange("silent");
    }
  }
}
