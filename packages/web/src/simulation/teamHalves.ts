import { HALVES, type Half } from "@office/core";

/** Everybody one tool runs on one computer. */
export interface TeamInRoom {
  source: string;
  half: Half;
  /** False while their computer can't be reached, because it sleeps or is switched off. */
  isAwake: boolean;
}

/** Which team has which half of the room. */
export class TeamHalves {
  #teams: readonly TeamInRoom[] = [];

  settle(teams: readonly TeamInRoom[]): void {
    this.#teams = teams;
  }

  /** With a single team everybody sits wherever they like. */
  get areShared(): boolean {
    return this.#teams.length > 1;
  }

  halfOf(source: string): Half {
    return this.#teams.find((team) => team.source === source)?.half ?? HALVES[0];
  }

  isAwake(source: string): boolean {
    return this.#teams.find((team) => team.source === source)?.isAwake ?? true;
  }
}
