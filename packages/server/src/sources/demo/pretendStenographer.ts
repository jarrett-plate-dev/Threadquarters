import { DICTATION_RATE } from "@office/core";
import type { Dictation, Stenographer } from "../../talk/stenographer.ts";

const WORDS = "This is the demo, so it only pretends to hear you. In your real office, what you say appears here while you say it.".split(" ");
const WORDS_A_SECOND = 3;
const BYTES_A_SECOND = DICTATION_RATE * 2;

/** Writes the same thing whatever you say, as fast as you talk. */
export class PretendStenographer implements Stenographer {
  start(onHeard: (text: string) => void): Dictation {
    const outcome = Promise.withResolvers<string>();
    let bytes = 0;
    let known = "";
    return {
      result: outcome.promise,
      hear(sound) {
        bytes += sound.byteLength;
        const text = WORDS.slice(0, Math.floor((bytes / BYTES_A_SECOND) * WORDS_A_SECOND)).join(" ");
        if (text === known) return;
        known = text;
        onHeard(text);
      },
      finish: () => outcome.resolve(known),
      drop: () => outcome.reject(new Error("You stopped talking to the office.")),
    };
  }
}
