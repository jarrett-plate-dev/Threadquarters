import { beforeEach, describe, expect, it, vi } from "vitest";
import type { DictationLine } from "../link/officeSocket.ts";

/** What a browser has and Node hasn't. */
vi.stubGlobal("window", { AudioWorkletNode: class {} });
const { Dictaphone } = await import("./dictation.ts");
type Listeners = Parameters<ConstructorParameters<typeof Dictaphone>[1] & {}>[1];

let sound: Listeners;
let said: (words: string) => void;
let written: PromiseWithResolvers<string>;
let allowed: PromiseWithResolvers<void>;
let microphone: { open: () => Promise<void>; finish: () => Promise<void>; close: ReturnType<typeof vi.fn<() => void>> };
let line: { hear: ReturnType<typeof vi.fn<DictationLine["hear"]>>; stop: ReturnType<typeof vi.fn<DictationLine["stop"]>> };
let dictaphone: InstanceType<typeof Dictaphone>;
let box: string;
const write = (words: string) => (box = words);

beforeEach(() => {
  written = Promise.withResolvers();
  allowed = Promise.withResolvers();
  microphone = { open: () => allowed.promise, finish: async () => {}, close: vi.fn<() => void>() };
  line = { hear: vi.fn<DictationLine["hear"]>(), stop: vi.fn<DictationLine["stop"]>() };
  const dictate = (onHeard: (words: string) => void) => {
    said = onHeard;
    return { ...line, result: written.promise };
  };
  dictaphone = new Dictaphone({ dictate }, (_rate, on) => {
    sound = on;
    return microphone;
  });
  box = "";
});

const listening = async () => {
  dictaphone.start(write);
  allowed.resolve();
  await vi.waitFor(() => expect(dictaphone.phase.value).toBe("listening"));
};

describe("talking instead of typing", () => {
  it("writes along, and waits for your last words when you are done", async () => {
    await listening();
    sound.sound(Int16Array.of(1, 2));
    expect(line.hear).toHaveBeenCalledOnce();
    said("Add a");
    expect(box).toBe("Add a");

    const done = dictaphone.finish();
    expect(dictaphone.phase.value).toBe("writing");
    await vi.waitFor(() => expect(line.stop).toHaveBeenCalledWith(true));
    written.resolve("Add a test.");
    await done;
    expect(box).toBe("Add a test.");
    expect(dictaphone.phase.value).toBe("off");
  });

  it("leaves the box alone once you type yourself", async () => {
    await listening();
    said("Add a");
    dictaphone.drop();
    expect(line.stop).toHaveBeenCalledWith(false);
    expect(microphone.close).toHaveBeenCalled();
    said("Add a test");
    written.resolve("Add a test.");
    await Promise.resolve();
    expect(box).toBe("Add a");
  });

  it("says why it doesn't hear you", async () => {
    dictaphone.start(write);
    allowed.reject(new Error("There is no microphone on this device."));
    await vi.waitFor(() => expect(dictaphone.problem.value).toBe("There is no microphone on this device."));
    expect(dictaphone.phase.value).toBe("off");
  });

  it("says when it didn't hear anything", async () => {
    await listening();
    written.resolve("");
    await vi.waitFor(() => expect(dictaphone.problem.value).toContain("didn't hear anything"));
  });

  it("lets go of a microphone you allowed too late", async () => {
    dictaphone.start(write);
    dictaphone.drop();
    allowed.resolve();
    await vi.waitFor(() => expect(microphone.close).toHaveBeenCalled());
    expect(dictaphone.phase.value).toBe("off");
  });
});
