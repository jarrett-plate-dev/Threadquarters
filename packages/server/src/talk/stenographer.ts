/** Writes down what you say into the microphone, so you don't have to type it. */
export interface Stenographer {
  /** `onHeard` gets everything you have said so far, each time there is more. The last words can still change. */
  start(onHeard: (text: string) => void): Dictation;
}

/** One time you talk, from the first word to the last. */
export interface Dictation {
  /** All of it, once you are done. Fails with words you can show, also when it breaks off halfway. */
  readonly result: Promise<string>;
  /** The next bit of sound: 16 bits, one channel, DICTATION_RATE samples a second. */
  hear(sound: Uint8Array): void;
  /** You are done talking. */
  finish(): void;
  /** Nobody wants the words any more. */
  drop(): void;
}
