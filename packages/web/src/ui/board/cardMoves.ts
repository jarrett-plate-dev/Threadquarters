import { signal, type Signal } from "@preact/signals";
import { COLUMNS, decideMove, type Card, type Destination } from "@office/core";
import type { OfficeSocket } from "../../link/officeSocket.ts";
import type { Focus } from "../../simulation/focus.ts";
import { messageOf } from "../office.ts";

/** A click wobbles a little. This much is a drag. */
const DRAG_STARTS_AT = 6;

const isDestination = (value: string | undefined): value is Destination => value === "archive" || COLUMNS.some((column) => column === value);

export const canMove = (card: Card, to: Destination): boolean => {
  const decision = decideMove(card, to);
  return decision !== null && !("refused" in decision);
};

/** Moving cards, by dragging or from a card's menu. The rules come from core, so the server agrees. */
export class CardMoves {
  /** The card in your hand and where the pointer is, in window pixels. */
  readonly inHand = signal<{ card: Card; x: number; y: number; over: Destination | null } | null>(null);
  readonly problem = signal<string | null>(null);
  /** Moved, and the server hasn't answered yet. */
  readonly moving = signal<ReadonlySet<string>>(new Set());
  readonly #socket: OfficeSocket;
  readonly #focus: Signal<Focus>;

  constructor(socket: OfficeSocket, focus: Signal<Focus>) {
    this.#socket = socket;
    this.#focus = focus;
  }

  /**
   * Call on pointer down. A press that never becomes a drag is a click. A finger doesn't drag notes, it
   * scrolls the board; there the note's own menu moves it.
   */
  pickUp(down: PointerEvent, card: Card, onClick: () => void): void {
    if (down.button !== 0) return;
    const letGo = new AbortController();
    const move = ({ clientX: x, clientY: y }: PointerEvent) => {
      const isDrag = this.inHand.value !== null || Math.hypot(x - down.clientX, y - down.clientY) > DRAG_STARTS_AT;
      if (isDrag && down.pointerType === "touch") letGo.abort();
      else if (isDrag) this.inHand.value = { card, x, y, over: destinationAt(x, y) };
    };
    const release = () => {
      letGo.abort();
      const held = this.inHand.value;
      this.inHand.value = null;
      return held;
    };
    const drop = () => {
      const held = release();
      if (!held) onClick();
      else if (held.over) void this.move(card, held.over);
    };
    window.addEventListener("pointermove", move, { signal: letGo.signal });
    window.addEventListener("pointerup", drop, { signal: letGo.signal });
    window.addEventListener("pointercancel", release, { signal: letGo.signal });
  }

  async move(card: Card, to: Destination): Promise<void> {
    this.problem.value = null;
    const decision = decideMove(card, to);
    if (decision === null) return;
    if ("refused" in decision) {
      this.problem.value = decision.refused;
      return;
    }
    if (decision.step === "ask") {
      this.#focus.value = { on: "talk", leadId: card.agentId! };
      return;
    }
    this.moving.value = new Set(this.moving.value).add(card.id);
    try {
      await this.#socket.act({ do: "move-card", cardId: card.id, to });
    } catch (error) {
      this.problem.value = messageOf(error);
    } finally {
      this.moving.value = new Set([...this.moving.value].filter((id) => id !== card.id));
    }
  }
}

function destinationAt(x: number, y: number): Destination | null {
  const zone = document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-drop]")?.dataset["drop"];
  return isDestination(zone) ? zone : null;
}
