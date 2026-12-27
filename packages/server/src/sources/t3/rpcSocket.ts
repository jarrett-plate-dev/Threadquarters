import type { T3Access } from "./access.ts";
import { openLine } from "./line.ts";
import { envelopeSchema } from "./wire.ts";

const PING_EVERY_MS = 10_000;
const SILENCE_LIMIT_MS = 35_000;

interface Stream {
  onValue: (value: unknown) => void;
  onEnd: (result: { value: unknown } | { failure: string }) => void;
}

/** One connection to T3's live feed. It never reconnects: when it closes, make a new one. */
export class RpcSocket {
  readonly #socket: WebSocket;
  readonly #streams = new Map<string, Stream>();
  #nextId = 1;
  #lastHeard = Date.now();

  private constructor(socket: WebSocket, onClose: () => void) {
    this.#socket = socket;
    const heartbeat = setInterval(() => {
      if (Date.now() - this.#lastHeard > SILENCE_LIMIT_MS) this.close();
      else this.#send({ _tag: "Ping" });
    }, PING_EVERY_MS);
    socket.addEventListener("message", (event) => this.#receive(String(event.data)));
    socket.addEventListener("close", () => {
      clearInterval(heartbeat);
      for (const stream of this.#streams.values()) stream.onEnd({ failure: "T3 Code closed the connection." });
      this.#streams.clear();
      onClose();
    });
  }

  static async open(access: T3Access, onClose: () => void): Promise<RpcSocket> {
    return new RpcSocket(await openLine(access, "/ws"), onClose);
  }

  subscribe(method: string, payload: object, stream: Stream): () => void {
    const id = String(this.#nextId++);
    this.#streams.set(id, stream);
    this.#send({ _tag: "Request", id, tag: method, payload, headers: [] });
    return () => {
      if (this.#streams.delete(id)) this.#send({ _tag: "Interrupt", requestId: id });
    };
  }

  call(method: string, payload: object): Promise<unknown> {
    return new Promise((resolve, reject) => {
      this.subscribe(method, payload, {
        onValue: () => {},
        onEnd: (result) => ("failure" in result ? reject(new Error(result.failure)) : resolve(result.value)),
      });
    });
  }

  close(): void {
    this.#socket.close();
  }

  #receive(text: string): void {
    this.#lastHeard = Date.now();
    const parsed: unknown = JSON.parse(text);
    for (const raw of Array.isArray(parsed) ? parsed : [parsed]) {
      const envelope = envelopeSchema.safeParse(raw);
      if (!envelope.success) continue;
      const message = envelope.data;
      if (message._tag === "Ping") {
        this.#send({ _tag: "Pong" });
        continue;
      }
      const stream = this.#streams.get(message.requestId);
      if (message._tag === "Chunk") {
        for (const value of message.values) stream?.onValue(value);
        // T3 sends the next chunk only after this one is acknowledged.
        this.#send({ _tag: "Ack", requestId: message.requestId });
      } else {
        this.#streams.delete(message.requestId);
        const { exit } = message;
        stream?.onEnd(exit._tag === "Success" ? { value: exit.value } : { failure: describeFailure(exit.cause) });
      }
    }
  }

  #send(message: object): void {
    if (this.#socket.readyState === WebSocket.OPEN) this.#socket.send(JSON.stringify(message));
  }
}

/** T3 wraps its reason a few layers deep; the innermost message is the readable one. */
function describeFailure(cause: unknown): string {
  const messages: string[] = [];
  JSON.stringify(cause, (key, value: unknown) => {
    if (key === "message" && typeof value === "string") messages.push(value);
    return value;
  });
  return messages.at(-1) ?? "T3 Code refused.";
}
