import { COLUMN_TITLES, USUAL_ORDER, type Agent, type AgentId, type Half, type OfficeAction } from "@office/core";
import type { Roster } from "../agents/roster.ts";
import type { Connector, Switchboard, Tool } from "../agents/switchboard.ts";
import type { BoardService } from "../board/boardService.ts";
import type { CabinetService } from "../cabinet/cabinetService.ts";
import type { OfficeLog } from "../log/officeLog.ts";
import type { MeetingService } from "../meeting/meetingService.ts";
import type { PresenceService } from "../presence/presenceService.ts";
import type { RoomService } from "../room/roomService.ts";
import type { ShopService } from "../shop/shopService.ts";
import type { TimerService } from "../timer/timerService.ts";

interface Parts {
  roster: Roster;
  switchboard: Switchboard;
  board: BoardService;
  cabinet: CabinetService;
  room: RoomService;
  shop: ShopService;
  timer: TimerService;
  meeting: MeetingService;
  presence: PresenceService;
  log: OfficeLog;
  connector: Connector;
}

/** A line for the log. `about` is the agent it concerns, or else the team. */
interface Description {
  text: string;
  about: Agent | { source: string } | null;
}

/**
 * The one door for everything you do in the office. Each action is written in the log before it
 * is carried out, and again if it fails, so the log also shows what was tried. Only the
 * furniture, the walls and the shop stay out of it: the log is about the work, and nobody should
 * have to dig for that between forty kicks.
 */
export class OfficeActions {
  readonly #parts: Parts;

  constructor(parts: Parts) {
    this.#parts = parts;
  }

  async run(action: OfficeAction): Promise<void> {
    const { log } = this.#parts;
    const description = this.#describe(action);
    if (description === null) return this.#carryOut(action);
    const { text, about } = description;
    log.writeYou(text, about);
    try {
      await this.#carryOut(action);
    } catch (error) {
      log.writeOffice(`That didn't work: ${error instanceof Error ? error.message : String(error)}`, about);
      throw error;
    }
  }

  async #carryOut(action: OfficeAction): Promise<void> {
    const { roster, board, cabinet, room, shop, timer, meeting, presence, connector } = this.#parts;
    switch (action.do) {
      case "ask":
        return this.#ask(action.agentId, action.text);
      case "ask-aside":
        return meeting.ask(action.agentId);
      case "add-note": {
        const { source, text, projectId, order, start } = action;
        if (!roster.source(source)) throw new Error("That computer isn't connected.");
        const isKnown = projectId === null || roster.projects().some((project) => project.id === projectId && project.source === source);
        if (!isKnown) throw new Error("That project isn't there any more.");
        const cardId = board.addNote({ source, text, projectId, order });
        if (start) await board.move(cardId, "in-progress");
        return;
      }
      case "move-card":
        return board.move(action.cardId, action.to);
      case "review": {
        const { id, source, text, agentId, projectId } = cabinet.find(action.recommendationId);
        if (action.verdict === "board") board.addNote({ source, text, projectId, order: USUAL_ORDER });
        if (action.verdict === "agent") await this.#ask(agentId, `Go ahead with this recommendation of yours:\n\n> ${text}`);
        return cabinet.close(id, action.verdict);
      }
      case "connect-this-computer":
        return this.#letIn(await connector.connectHere(), action.half);
      case "connect-computer":
        return this.#letIn(await connector.connect(action.place, action.link), action.half);
      case "move-furniture":
        return room.moveFurniture(action.piece, action.to);
      case "put-furniture-back":
        return room.putFurnitureBack();
      case "break-wall":
        return room.breakWall(action.hole);
      case "repair-wall":
        return room.repairWall(action.holeId);
      case "buy":
        return shop.buy(action.good);
      case "use-look":
        return shop.use(action.part, action.good);
      case "start-timer":
        return timer.begin(action.kind, action.minutes, action.about);
      case "extend-timer":
        return timer.extend(action.minutes);
      case "stop-timer":
        return timer.putAway();
      case "close-away":
        return presence.putAway();
    }
  }

  #letIn(tool: Tool, wish: Half | null): void {
    const { switchboard, room, roster } = this.#parts;
    const present = roster.statuses().map(({ source }) => source);
    switchboard.open(tool, room.halfFor(tool.source.id, wish, present));
  }

  /** Some helpers only listen to their lead, so the lead gets the message. */
  async #ask(id: AgentId, text: string): Promise<void> {
    const { roster, switchboard } = this.#parts;
    const agent = roster.find(id);
    const listener = agent && !agent.reachable && agent.leadId !== null ? roster.find(agent.leadId) : agent;
    if (!listener) throw new Error("That agent is gone.");
    await switchboard.toAgent(listener.id).ask(listener.id, text);
  }

  /** Null for what isn't written down. */
  #describe(action: OfficeAction): Description | null {
    const { roster, board, cabinet, timer } = this.#parts;
    switch (action.do) {
      case "ask":
        return { text: `asked: ${action.text}`, about: roster.find(action.agentId) ?? null };
      case "ask-aside":
        return { text: "asked in a meeting how it is going", about: roster.find(action.agentId) ?? null };
      case "add-note":
        return { text: `${action.start ? "started an agent on" : "put a note on the board"}: ${action.text}`, about: { source: action.source } };
      case "move-card": {
        const card = board.card(action.cardId);
        const agent = card?.agentId ? roster.find(card.agentId) : undefined;
        return { text: `moved "${card?.title ?? "a card"}" to ${COLUMN_TITLES[action.to]}`, about: agent ?? (card ? { source: card.source } : null) };
      }
      case "review": {
        const recommendation = cabinet.open().find(({ id }) => id === action.recommendationId);
        const verdict = { board: "put on the board", agent: "told the agent to go ahead with", dismissed: "dismissed" }[action.verdict];
        const agent = recommendation ? roster.find(recommendation.agentId) : undefined;
        return { text: `${verdict}: ${recommendation?.text ?? "a recommendation"}`, about: agent ?? null };
      }
      case "connect-this-computer":
        return { text: "connected this computer", about: null };
      case "connect-computer":
        // The link lets anybody in who has it, so it stays out of the log.
        return { text: `connected the computer "${action.place}"`, about: null };
      case "start-timer": {
        const { kind, minutes, about } = action;
        return { text: kind === "break" ? `took a break of ${minutes} min` : `started focusing for ${minutes} min${about ? `: ${about}` : ""}`, about: null };
      }
      case "extend-timer":
        return { text: `added ${action.minutes} min to the timer`, about: null };
      case "stop-timer": {
        const running = timer.state().timer;
        return running && !running.isOver ? { text: running.kind === "focus" ? "stopped focusing" : "ended the break", about: null } : null;
      }
      case "move-furniture":
      case "put-furniture-back":
      case "break-wall":
      case "repair-wall":
      case "buy":
      case "use-look":
      case "close-away":
        return null;
    }
  }
}
