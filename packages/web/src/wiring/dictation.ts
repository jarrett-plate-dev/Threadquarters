import { DICTATION_RATE } from "@office/core";
import { signal } from "@preact/signals";
import { Microphone } from "../input/microphone.ts";
import type { DictationLine, OfficeSocket } from "../link/officeSocket.ts";
import { messageOf, type Dictation } from "../ui/office.ts";

/** One time that you talk. */
interface Take {
  microphone: Pick<Microphone, "open" | "finish" | "close">;
  line: DictationLine | null;
  isOver: Promise<void>;
}

type OpenMicrophone = (...listeners: ConstructorParameters<typeof Microphone>) => Take["microphone"];

/** Your microphone at one end, and whoever writes it down at the other. */
export class Dictaphone implements Dictation {
  readonly isPossible = Microphone.isPossible;
  readonly phase = signal<"off" | "opening" | "listening" | "writing">("off");
  readonly loudness = signal(0);
  readonly problem = signal<string | null>(null);
  readonly #socket: Pick<OfficeSocket, "dictate">;
  readonly #openMicrophone: OpenMicrophone;
  #take: Take | null = null;

  constructor(socket: Pick<OfficeSocket, "dictate">, openMicrophone: OpenMicrophone = (...listeners) => new Microphone(...listeners)) {
    this.#socket = socket;
    this.#openMicrophone = openMicrophone;
  }

  start = (write: (words: string) => void): void => {
    this.drop();
    this.phase.value = "opening";
    const microphone = this.#openMicrophone(DICTATION_RATE, {
      sound: (piece) => take.line?.hear(piece),
      loudness: (loudness) => (this.loudness.value = loudness),
      lost: () => void this.finish(),
    });
    const take: Take = { microphone, line: null, isOver: Promise.resolve() };
    this.#take = take;
    take.isOver = this.#record(take, write)
      .catch((error: unknown) => {
        if (this.#take === take) this.problem.value = messageOf(error);
      })
      .finally(() => {
        microphone.close();
        if (this.#take === take) this.#rest();
      });
  };

  finish = async (): Promise<void> => {
    const take = this.#take;
    if (!take) return;
    if (!take.line) return this.drop();
    if (this.phase.value === "listening") {
      this.phase.value = "writing";
      await take.microphone.finish();
      take.line.stop(true);
    }
    await take.isOver;
  };

  drop = (): void => {
    const take = this.#take;
    this.#rest();
    this.problem.value = null;
    take?.microphone.close();
    take?.line?.stop(false);
  };

  async #record(take: Take, write: (words: string) => void): Promise<void> {
    const isWanted = () => this.#take === take;
    await take.microphone.open();
    if (!isWanted()) return;
    // Whoever writes it down comes second: they don't wait as long as you may need to allow the microphone.
    take.line = this.#socket.dictate((words) => {
      if (isWanted()) write(words);
    });
    this.phase.value = "listening";
    const words = await take.line.result;
    if (!isWanted()) return;
    write(words);
    if (words === "") this.problem.value = "I didn't hear anything. Is the right microphone on?";
  }

  #rest(): void {
    this.#take = null;
    this.phase.value = "off";
    this.loudness.value = 0;
  }
}
