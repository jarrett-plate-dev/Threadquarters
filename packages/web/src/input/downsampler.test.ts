import { describe, expect, it } from "vitest";
import { Downsampler } from "./downsampler.ts";

/** A second of a tone, in the small bits a browser hands out. */
function bits(rate: number, hertz: number): Float32Array[] {
  const tone = Float32Array.from({ length: rate }, (_, index) => Math.sin((2 * Math.PI * hertz * index) / rate));
  return Array.from({ length: Math.ceil(rate / 128) }, (_, index) => tone.subarray(index * 128, (index + 1) * 128));
}

/** How often it goes from below zero to above. */
const waves = (sound: number[]) => sound.filter((value, index) => index > 0 && sound[index - 1]! < 0 && value >= 0).length;

describe("sound for the one who writes along", () => {
  it.each([48_000, 44_100, 16_000, 8_000])("keeps its length and its pitch from a microphone at %i", (rate) => {
    const downsampler = new Downsampler(rate, 16_000, 1_600);
    const pieces = bits(rate, 300).flatMap((bit) => downsampler.feed(bit));
    expect(pieces.length).toBeGreaterThanOrEqual(9);
    expect(pieces.every((piece) => piece.length === 1_600)).toBe(true);
    const sound = pieces.slice(0, 9).flatMap((piece) => [...piece]);
    expect(Math.abs(waves(sound) - 270)).toBeLessThanOrEqual(1);
    expect(Math.max(...sound)).toBeGreaterThan(30_000);
  });

  it("doesn't turn over when somebody shouts", () => {
    const [piece] = new Downsampler(16_000, 16_000, 2).feed(Float32Array.of(1.8, -1.8));
    expect([...piece!]).toEqual([32_767, -32_767]);
  });
});
