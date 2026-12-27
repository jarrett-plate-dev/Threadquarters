/** A list of listeners. Services use one to tell others what happened without knowing who cares. */
export class Topic<T> {
  readonly #listeners = new Set<(value: T) => void>();

  subscribe(listener: (value: T) => void): () => void {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  publish(value: T): void {
    for (const listener of [...this.#listeners]) listener(value);
  }
}
