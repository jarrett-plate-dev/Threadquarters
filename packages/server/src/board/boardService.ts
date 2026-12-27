import { USUAL_ORDER, decideMove, layOutBoard, noteCardId, type Agent, type AgentId, type Card, type Destination, type MoveStep, type Note } from "@office/core";
import { isDeepStrictEqual } from "node:util";
import type { Roster } from "../agents/roster.ts";
import type { Switchboard } from "../agents/switchboard.ts";
import { Topic } from "../shared/topic.ts";
import type { NoteStore } from "./noteStore.ts";

/** Cards move by themselves at midnight. */
const CLOCK_MS = 60_000;

/** The whiteboard: lays out the cards and carries out moves. The rules themselves are in core/board.ts. */
export class BoardService {
  readonly changed = new Topic<Card[]>();
  readonly #roster: Roster;
  readonly #notes: NoteStore;
  readonly #switchboard: Switchboard;
  #cards: Card[] = [];
  #clock: NodeJS.Timeout | null = null;

  constructor(roster: Roster, notes: NoteStore, switchboard: Switchboard) {
    this.#roster = roster;
    this.#notes = notes;
    this.#switchboard = switchboard;
  }

  start(): void {
    this.#layOut();
    this.#roster.updated.subscribe(() => this.#layOut());
    this.#clock = setInterval(() => this.#layOut(), CLOCK_MS);
  }

  stop(): void {
    if (this.#clock) clearInterval(this.#clock);
  }

  cards(): Card[] {
    return this.#cards;
  }

  card(id: string): Card | undefined {
    return this.#cards.find((card) => card.id === id);
  }

  /** Returns the id of the new card. */
  addNote(written: Pick<Note, "source" | "text" | "projectId" | "order">): string {
    const note = this.#notes.add(written);
    this.#layOut();
    return noteCardId(note.id);
  }

  async move(cardId: string, to: Destination): Promise<void> {
    const card = this.card(cardId);
    if (!card) throw new Error("That card is no longer on the board.");
    const decision = decideMove(card, to);
    if (decision === null) return;
    if ("refused" in decision) throw new Error(decision.refused);
    await this.#carryOut(decision.step, card);
    this.#layOut();
  }

  async #carryOut(step: MoveStep, card: Card): Promise<void> {
    const noteId = card.id.slice("note:".length);
    // Asked for only where it is needed: notes can be cleared away while their computer isn't connected.
    const commands = () => this.#switchboard.toTeam(card.source);
    switch (step) {
      case "start":
        // Decided by decideMove: a note without a project never gets here.
        this.#notes.setStarted(noteId, await commands().start({ projectId: card.projectId!, text: card.title, order: card.order ?? USUAL_ORDER }));
        return;
      case "finish-note":
        return this.#notes.setDone(noteId, new Date().toISOString());
      case "reopen-note":
        return this.#notes.setDone(noteId, null);
      case "archive-note":
        return this.#notes.archive(noteId);
      case "park":
        return this.#notes.park({ agentId: card.agentId!, since: this.#agent(card.agentId).since });
      case "unpark":
        return this.#notes.unpark(card.agentId!);
      case "sign-off":
        return commands().signOff(card.agentId!);
      case "reopen":
        return commands().reopen(card.agentId!);
      case "archive-agent":
        return commands().archive(card.agentId!);
      case "ask":
        throw new Error("Tell the agent what to do next, and its card moves by itself.");
    }
  }

  #agent(id: AgentId | null): Agent {
    const agent = id === null ? undefined : this.#roster.find(id);
    if (!agent) throw new Error("That agent is gone.");
    return agent;
  }

  #layOut(): void {
    const cards = layOutBoard(this.#roster.everyone(), this.#notes.notes(), this.#notes.parkings(), new Date());
    if (isDeepStrictEqual(cards, this.#cards)) return;
    this.#cards = cards;
    this.changed.publish(cards);
  }
}
