import type { AgentId, Aside, Report } from "@office/core";
import type { Roster } from "../agents/roster.ts";
import type { Switchboard } from "../agents/switchboard.ts";
import { Topic } from "../shared/topic.ts";
import { statusQuestion } from "./question.ts";

/** Every answer is a program of its own on that computer for a few seconds. */
const ANSWERING_AT_ONCE = 3;

/** What agents have to say in a meeting: read from their work for free, or in their own words if you ask. */
export class MeetingService {
  readonly changed = new Topic<Aside[]>();
  readonly #roster: Roster;
  readonly #switchboard: Switchboard;
  /** The last answer of everybody who is here. Not worth keeping for longer. */
  readonly #asides = new Map<AgentId, Aside>();
  readonly #waiting: (() => void)[] = [];
  #answering = 0;

  constructor(roster: Roster, switchboard: Switchboard) {
    this.#roster = roster;
    this.#switchboard = switchboard;
    roster.left.subscribe((id) => {
      if (this.#asides.delete(id)) this.#tell();
    });
  }

  asides(): Aside[] {
    return [...this.#asides.values()];
  }

  async report(id: AgentId): Promise<Report> {
    const source = this.#roster.sourceOf(id);
    if (!source) throw new Error("That agent is gone.");
    return source.report(id);
  }

  /** Done when the agent has answered. Until then it is on the list as somebody who is thinking. */
  async ask(id: AgentId): Promise<void> {
    const current = this.#asides.get(id);
    if (current && current.text === null && current.problem === null) return;
    const commands = this.#switchboard.toAgent(id);
    const aside: Aside = { agentId: id, askedAt: new Date().toISOString(), text: null, problem: null };
    this.#note(aside);
    await this.#turn();
    try {
      const question = statusQuestion(await this.report(id), new Date().toISOString());
      this.#note({ ...aside, text: await commands.askAside(id, question) });
    } catch (error) {
      this.#note({ ...aside, problem: error instanceof Error ? error.message : String(error) });
      throw error;
    } finally {
      this.#answering--;
      this.#waiting.shift()?.();
    }
  }

  /** Waits until not too many are answering already. */
  async #turn(): Promise<void> {
    while (this.#answering >= ANSWERING_AT_ONCE) await new Promise<void>((resolve) => this.#waiting.push(resolve));
    this.#answering++;
  }

  #note(aside: Aside): void {
    this.#asides.set(aside.agentId, aside);
    this.#tell();
  }

  #tell(): void {
    this.changed.publish(this.asides());
  }
}
