import { OFFICE_SOCKET_PATH, type ConnectGuide, type ServerMessage } from "@office/core";
import type { Server } from "node:http";
import { WebSocketServer, type WebSocket } from "ws";
import type { OfficeActions } from "../actions/officeActions.ts";
import type { Roster } from "../agents/roster.ts";
import type { BoardService } from "../board/boardService.ts";
import type { CabinetService } from "../cabinet/cabinetService.ts";
import type { OfficeLog } from "../log/officeLog.ts";
import type { MeetingService } from "../meeting/meetingService.ts";
import type { PresenceService } from "../presence/presenceService.ts";
import type { StationFinder } from "../radio/stationFinder.ts";
import type { RoomService } from "../room/roomService.ts";
import type { ShopService } from "../shop/shopService.ts";
import type { DeskListener } from "../talk/deskListener.ts";
import type { Dictation, Stenographer } from "../talk/stenographer.ts";
import type { TimerService } from "../timer/timerService.ts";
import type { WorkWatch } from "../work/workWatch.ts";
import { clientMessageSchema } from "./clientMessage.ts";
import type { Doorkeeper } from "./trust.ts";

export interface OfficeServices {
  roster: Roster;
  board: BoardService;
  cabinet: CabinetService;
  room: RoomService;
  shop: ShopService;
  work: WorkWatch;
  timer: TimerService;
  meeting: MeetingService;
  presence: PresenceService;
  stations: StationFinder;
  log: OfficeLog;
  desks: DeskListener;
  stenographer: Stenographer;
  actions: OfficeActions;
  connectGuide: ConnectGuide;
}

const LARGEST_MESSAGE = 256 * 1024;

/** Connects open browsers to the services. It passes things on and decides nothing. */
export function attachOfficeSocket(server: Server, door: Doorkeeper, services: OfficeServices): void {
  const sockets = new WebSocketServer({ noServer: true, maxPayload: LARGEST_MESSAGE });
  server.on("upgrade", (request, socket, head) => {
    if (request.url !== OFFICE_SOCKET_PATH || !door.isFromOfficePage(request.headers)) {
      socket.end("HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n");
      return;
    }
    sockets.handleUpgrade(request, socket, head, (client) => welcome(client, services));
  });
}

function welcome(client: WebSocket, { roster, board, cabinet, room, shop, work, timer, meeting, presence, stations, log, desks, stenographer, actions, connectGuide }: OfficeServices): void {
  const send = (message: ServerMessage) => client.send(JSON.stringify(message));
  let stopListening = () => {};
  let dictation: Dictation | null = null;

  send({
    type: "welcome",
    agents: roster.inTheRoom(),
    sources: roster.statuses(),
    projects: roster.projects(),
    models: roster.models(),
    cards: board.cards(),
    recommendations: cabinet.open(),
    room: room.now(),
    shop: shop.state(),
    work: work.list(),
    timer: timer.state(),
    asides: meeting.asides(),
    away: presence.away(),
    connectGuide,
    log: log.page(),
  });
  const subscriptions = [
    roster.arrivedOrChanged.subscribe((agent) => send({ type: "agent-present", agent })),
    roster.left.subscribe((id) => send({ type: "agent-left", id })),
    roster.statusChanged.subscribe((status) => send({ type: "source-status", status })),
    roster.projectsChanged.subscribe((projects) => send({ type: "projects", projects })),
    roster.modelsChanged.subscribe((models) => send({ type: "models", models })),
    board.changed.subscribe((cards) => send({ type: "cards", cards })),
    cabinet.changed.subscribe((recommendations) => send({ type: "recommendations", recommendations })),
    room.changed.subscribe((room) => send({ type: "room", room })),
    shop.changed.subscribe((shop) => send({ type: "shop", shop })),
    shop.paid.subscribe((pay) => send({ type: "paid", pay })),
    work.watch((work) => send({ type: "work", work })),
    timer.changed.subscribe((timer) => send({ type: "timer", timer })),
    meeting.changed.subscribe((asides) => send({ type: "asides", asides })),
    presence.changed.subscribe((away) => send({ type: "away", away })),
    log.added.subscribe((entry) => send({ type: "log-entry", entry })),
  ];

  const sendProblem = (requestId: number) => (error: unknown) =>
    send({ type: "answer", requestId, problem: error instanceof Error ? error.message : "That didn't work." });

  client.on("message", (data, isSound) => {
    if (isSound) {
      dictation?.hear(data as Buffer);
      return;
    }
    const parsed = clientMessageSchema.safeParse(parseJson(String(data)));
    if (!parsed.success) return;
    const message = parsed.data;
    switch (message.type) {
      case "here":
        presence.seeYou();
        return;
      case "listen":
        stopListening();
        stopListening = message.leadId === null ? () => {} : desks.listen(message.leadId, (talk) => send({ type: "talk", talk }));
        return;
      case "act":
        actions.run(message.action).then(() => send({ type: "answer", requestId: message.requestId, problem: null }), sendProblem(message.requestId));
        return;
      case "read-log":
        send({ type: "log-page", requestId: message.requestId, page: log.page(message.before, message.agentId) });
        return;
      case "read-report": {
        const { requestId, agentId } = message;
        meeting.report(agentId).then((report) => send({ type: "report", requestId, report }), sendProblem(requestId));
        return;
      }
      case "read-branches": {
        const { requestId, source, projectId } = message;
        const branches = roster.source(source)?.branches(projectId) ?? Promise.resolve([]);
        branches.then((found) => send({ type: "branches", requestId, branches: found }), sendProblem(requestId));
        return;
      }
      case "find-stations": {
        const { requestId, words } = message;
        stations.find(words).then((found) => send({ type: "stations", requestId, stations: found }), sendProblem(requestId));
        return;
      }
      case "dictate": {
        const { requestId } = message;
        dictation?.drop();
        dictation = stenographer.start((text) => send({ type: "heard", dictation: requestId, text }));
        dictation.result.then((text) => send({ type: "dictated", requestId, text }), sendProblem(requestId));
        return;
      }
      case "stop-dictating":
        if (message.keep) dictation?.finish();
        else dictation?.drop();
    }
  });
  client.on("error", () => client.terminate());
  client.on("close", () => {
    stopListening();
    dictation?.drop();
    for (const unsubscribe of subscriptions) unsubscribe();
  });
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}
