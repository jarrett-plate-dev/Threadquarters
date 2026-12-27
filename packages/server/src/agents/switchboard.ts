import type { AgentId, ConnectGuide, Half } from "@office/core";
import type { AgentCommands } from "./agentCommands.ts";
import type { AgentSource } from "./agentSource.ts";
import type { Roster } from "./roster.ts";

/** The tool that runs a team: what it tells us, and what we can ask of it. */
export interface Tool {
  readonly source: AgentSource;
  readonly commands: AgentCommands;
}

/** Gets into the tool on a computer: this one, or another one with a link that computer made for you. */
export interface Connector {
  readonly guide: ConnectGuide;
  connectHere(): Promise<Tool>;
  connect(place: string, link: string): Promise<Tool>;
}

/** Lets teams in, and puts every order through to the tool it is for. */
export class Switchboard {
  readonly #roster: Roster;
  readonly #lines = new Map<string, AgentCommands>();

  constructor(roster: Roster) {
    this.#roster = roster;
  }

  open({ source, commands }: Tool, half: Half): void {
    if (this.#lines.has(source.id)) return;
    this.#lines.set(source.id, commands);
    this.#roster.follow(source, half);
  }

  toTeam(source: string): AgentCommands {
    const line = this.#lines.get(source);
    if (!line) throw new Error("That computer isn't connected.");
    return line;
  }

  toAgent(id: AgentId): AgentCommands {
    const agent = this.#roster.find(id);
    if (!agent) throw new Error("That agent is gone.");
    return this.toTeam(agent.source);
  }
}
