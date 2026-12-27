/** New furniture falls from here, one piece after another. */
const FALL = { from: 4.5, seconds: 0.55, apart: 0.22 };

/** What you bought on its way down from the ceiling. */
export class Arrivals {
  /** Seconds until each of them stands. */
  readonly #left = new Map<string, number>();

  /** `after` so many seconds the first one lets go. */
  expect(pieces: readonly string[], after: number): void {
    pieces.forEach((piece, index) => this.#left.set(piece, after + index * FALL.apart + FALL.seconds));
  }

  heightOf(piece: string): number {
    const left = this.#left.get(piece) ?? 0;
    const fallen = Math.max(0, 1 - left / FALL.seconds);
    return left > 0 ? FALL.from * (1 - fallen ** 2) : 0;
  }

  /** Tells what came down. */
  update(seconds: number): string[] {
    return [...this.#left].flatMap(([piece, before]) => {
      this.#left.set(piece, before - seconds);
      if (before > seconds) return [];
      this.#left.delete(piece);
      return [piece];
    });
  }
}
