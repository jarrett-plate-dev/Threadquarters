import { OFFICE_SOCKET_PATH, type AgentId, type ClientMessage, type LogPage, type OfficeAction, type Report, type ServerMessage, type Station } from "@office/core";

const FIRST_RETRY_MS = 500;
const LONGEST_RETRY_MS = 10_000;

type Answer = Extract<ServerMessage, { requestId: number }>;
type Heard = Extract<ServerMessage, { type: "heard" }>;
type News = Exclude<ServerMessage, Answer | Heard>;

interface Waiting {
  take(answer: Answer): void;
  giveUp(): void;
}

/** One time you talk into the microphone, as this end of the line sees it. */
export interface DictationLine {
  /** All you said, once you are done. Fails with words you can show. */
  readonly result: Promise<string>;
  hear(sound: Int16Array<ArrayBuffer>): void;
  /** Without `keep`, nobody wants the words any more. */
  stop(keep: boolean): void;
}

const DROPPED = "The connection dropped before the answer came. The logbook shows whether it went through.";
const DROPPED_WHILE_TALKING = "The connection dropped while you were talking. Try again in a moment.";

/** The line to the office server. Reconnects by itself and matches answers to what was asked. */
export class OfficeSocket {
  readonly #onNews: (news: News) => void;
  readonly #onConnected: (connected: boolean) => void;
  readonly #waiting = new Map<number, Waiting>();
  #socket: WebSocket | null = null;
  #listeningTo: AgentId | null = null;
  #dictation: { requestId: number; onHeard: (text: string) => void } | null = null;
  #requests = 0;
  #retryMs = FIRST_RETRY_MS;
  #retry: ReturnType<typeof setTimeout> | undefined;

  constructor(on: { news: (news: News) => void; connected: (connected: boolean) => void }) {
    this.#onNews = on.news;
    this.#onConnected = on.connected;
  }

  connect(): void {
    clearTimeout(this.#retry);
    const socket = new WebSocket(`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}${OFFICE_SOCKET_PATH}`);
    this.#socket = socket;
    socket.onopen = () => {
      this.#retryMs = FIRST_RETRY_MS;
      this.#onConnected(true);
      if (this.#listeningTo) this.#send({ type: "listen", leadId: this.#listeningTo });
    };
    socket.onmessage = ({ data }) => this.#receive(JSON.parse(String(data)) as ServerMessage);
    socket.onclose = () => {
      this.#onConnected(false);
      for (const waiting of this.#waiting.values()) waiting.giveUp();
      this.#waiting.clear();
      this.#retry = setTimeout(() => this.connect(), this.#retryMs);
      this.#retryMs = Math.min(this.#retryMs * 2, LONGEST_RETRY_MS);
    };
  }

  /**
   * For after a phone was asleep: its line can be dead without anybody having noticed, and then the
   * room would stand still. Leaves a line alone that still owes you an answer.
   */
  refresh(): void {
    if (this.#waiting.size > 0) return;
    const old = this.#socket;
    if (old) {
      old.onopen = old.onmessage = old.onclose = null;
      old.close();
    }
    this.connect();
  }

  /** False when it didn't get through. */
  sayHere(): boolean {
    return this.#send({ type: "here" });
  }

  /** Which desk you are standing at. Survives a reconnect. */
  listen(leadId: AgentId | null): void {
    if (leadId === this.#listeningTo) return;
    this.#listeningTo = leadId;
    this.#send({ type: "listen", leadId });
  }

  /** Fails with words you can show. */
  act(action: OfficeAction): Promise<void> {
    return this.#ask((requestId) => ({ type: "act", requestId, action })).then(() => {});
  }

  async readLog(before: number | null, agentId: AgentId | null): Promise<LogPage> {
    const answer = await this.#ask((requestId) => ({ type: "read-log", requestId, before, agentId }));
    if (answer.type !== "log-page") throw new Error("The log didn't open.");
    return answer.page;
  }

  /** Where a worktree can start, the likeliest first. */
  async readBranches(source: string, projectId: string): Promise<string[]> {
    const answer = await this.#ask((requestId) => ({ type: "read-branches", requestId, source, projectId }));
    if (answer.type !== "branches") throw new Error("The branches didn't come.");
    return answer.branches;
  }

  /** Where an agent stands, read from what it did. */
  async readReport(agentId: AgentId): Promise<Report> {
    const answer = await this.#ask((requestId) => ({ type: "read-report", requestId, agentId }));
    if (answer.type !== "report") throw new Error("The report didn't come.");
    return answer.report;
  }

  /** Radio stations, by name or by what they play. */
  async findStations(words: string): Promise<Station[]> {
    const answer = await this.#ask((requestId) => ({ type: "find-stations", requestId, words }));
    if (answer.type !== "stations") throw new Error("The stations didn't come.");
    return answer.stations;
  }

  /** Has your words written down. `onHeard` gets all you have said so far, each time there is more. */
  dictate(onHeard: (text: string) => void): DictationLine {
    const asked = this.#ask((requestId) => {
      this.#dictation = { requestId, onHeard };
      return { type: "dictate", requestId };
    }, DROPPED_WHILE_TALKING);
    return {
      result: asked.then((answer) => (answer.type === "dictated" ? answer.text : "")),
      hear: (sound) => {
        if (this.#socket?.readyState === WebSocket.OPEN) this.#socket.send(sound);
      },
      stop: (keep) => void this.#send({ type: "stop-dictating", keep }),
    };
  }

  async #ask(question: (requestId: number) => ClientMessage, ifDropped = DROPPED): Promise<Answer> {
    const answer = await this.#answerTo(question, ifDropped);
    if (answer.type === "answer" && answer.problem !== null) throw new Error(answer.problem);
    return answer;
  }

  #answerTo(question: (requestId: number) => ClientMessage, ifDropped: string): Promise<Answer> {
    return new Promise((resolve, reject) => {
      const requestId = ++this.#requests;
      if (!this.#send(question(requestId))) return reject(new Error("There is no connection to the office right now."));
      this.#waiting.set(requestId, {
        take: resolve,
        giveUp: () => reject(new Error(ifDropped)),
      });
    });
  }

  #send(message: ClientMessage): boolean {
    if (this.#socket?.readyState !== WebSocket.OPEN) return false;
    this.#socket.send(JSON.stringify(message));
    return true;
  }

  #receive(message: ServerMessage): void {
    if (message.type === "heard") {
      if (this.#dictation?.requestId === message.dictation) this.#dictation.onHeard(message.text);
      return;
    }
    if (!("requestId" in message)) return this.#onNews(message);
    this.#waiting.get(message.requestId)?.take(message);
    this.#waiting.delete(message.requestId);
  }
}
