import { setTimeout as sleep } from "node:timers/promises";
import type { Reach } from "../../agents/agentSource.ts";
import { Topic } from "../../shared/topic.ts";
import type { WayIn } from "./access.ts";
import { KeyRefusedError } from "./line.ts";
import { RpcSocket } from "./rpcSocket.ts";

const RETRY_MS = [1_000, 2_000, 5_000, 10_000, 30_000];
const DOWNLOAD_LIMIT_MS = 30_000;

interface Subscription {
  method: string;
  payload: object;
  onValue: (value: unknown) => void;
  stop: () => void;
}

/** Keeps a line to one T3 Code open. Subscriptions survive a reconnect and start over with a fresh snapshot. */
export class T3Connection {
  readonly status = new Topic<Reach>();
  environmentId: string | null = null;
  #origin: string | null = null;
  readonly #wayIn: WayIn;
  readonly #stopped = new AbortController();
  readonly #subscriptions = new Set<Subscription>();
  #socket: RpcSocket | null = null;
  #failures = 0;
  #waiting = new AbortController();

  constructor(wayIn: WayIn) {
    this.#wayIn = wayIn;
  }

  start(): void {
    void this.#keepOpen();
  }

  stop(): void {
    this.#stopped.abort();
    this.#socket?.close();
  }

  get isOpen(): boolean {
    return this.#socket !== null;
  }

  /** For when something changed that makes another try worthwhile. If one is going on, the next follows right after it. */
  retryNow(): void {
    this.#waiting.abort();
  }

  subscribe(method: string, payload: object, onValue: (value: unknown) => void): () => void {
    const subscription: Subscription = { method, payload, onValue, stop: () => {} };
    this.#subscriptions.add(subscription);
    if (this.#socket) this.#open(subscription, this.#socket);
    return () => {
      this.#subscriptions.delete(subscription);
      subscription.stop();
    };
  }

  async call(method: string, payload: object): Promise<unknown> {
    if (!this.#socket) throw new Error("T3 Code isn't connected right now.");
    return this.#socket.call(method, payload);
  }

  /** Something T3 has ready, at the address it gave for it. */
  async download(address: string): Promise<Uint8Array> {
    const origin = this.#origin;
    if (origin === null) throw new Error("T3 Code isn't connected right now.");
    const url = new URL(address, origin);
    if (url.origin !== new URL(origin).origin) throw new Error("T3 Code pointed somewhere else.");
    const response = await fetch(url, { signal: AbortSignal.timeout(DOWNLOAD_LIMIT_MS), redirect: "error" });
    if (!response.ok) throw new Error(`T3 Code answered ${response.status}.`);
    return new Uint8Array(await response.arrayBuffer());
  }

  /** The line works both ways: retries start short again. */
  confirm(): void {
    this.#failures = 0;
    this.status.publish({ state: "connected", problem: null, needsConnecting: false });
  }

  async #keepOpen(): Promise<void> {
    while (!this.#stopped.signal.aborted) {
      this.#waiting = new AbortController();
      try {
        await this.#openOnce();
        this.status.publish({ state: "connecting", problem: "Lost the connection to T3 Code. Trying again.", needsConnecting: false });
      } catch (error) {
        this.status.publish({ state: "offline", ...this.#describe(error) });
      }
      const wait = RETRY_MS[Math.min(this.#failures++, RETRY_MS.length - 1)];
      const signal = AbortSignal.any([this.#stopped.signal, this.#waiting.signal]);
      await sleep(wait, undefined, { signal }).catch(() => {});
    }
  }

  /** Resolves when an open connection ends, throws when none could be made. */
  async #openOnce(): Promise<void> {
    const access = await this.#wayIn.read();
    this.environmentId = access.environmentId;
    this.#origin = access.origin;
    const closed = Promise.withResolvers<void>();
    const socket = await RpcSocket.open(access, closed.resolve);
    if (this.#stopped.signal.aborted) socket.close();
    this.#socket = socket;
    for (const subscription of this.#subscriptions) this.#open(subscription, socket);
    await closed.promise;
    this.#socket = null;
  }

  #open(subscription: Subscription, socket: RpcSocket): void {
    const { method, payload, onValue } = subscription;
    subscription.stop = socket.subscribe(method, payload, {
      onValue,
      onEnd: (result) => {
        if ("failure" in result) console.error(`T3 ended ${method}: ${result.failure}`);
      },
    });
  }

  #describe(error: unknown): Omit<Reach, "state"> {
    if (error instanceof KeyRefusedError) return { problem: this.#wayIn.refused, needsConnecting: true };
    const problem = error instanceof Error && error.message ? error.message : "Can't reach T3 Code.";
    return { problem, needsConnecting: false };
  }
}
