/** Puts the services together around the tools that run the agents. */
import { createServer } from "node:http";
import { OfficeActions } from "./actions/officeActions.ts";
import { Roster } from "./agents/roster.ts";
import { Switchboard, type Connector, type Tool } from "./agents/switchboard.ts";
import { BoardService } from "./board/boardService.ts";
import { NoteStore } from "./board/noteStore.ts";
import { CabinetService } from "./cabinet/cabinetService.ts";
import { RecommendationStore } from "./cabinet/recommendationStore.ts";
import { host, peopleDir, port, webDir } from "./config.ts";
import { attachOfficeSocket } from "./gateway/officeSocket.ts";
import { isForPicture, servePicture } from "./gateway/pictures.ts";
import { serveStatic } from "./gateway/staticFiles.ts";
import { findTailnet } from "./gateway/tailnet.ts";
import { Doorkeeper } from "./gateway/trust.ts";
import { OfficeLog } from "./log/officeLog.ts";
import { MeetingService } from "./meeting/meetingService.ts";
import { PresenceService } from "./presence/presenceService.ts";
import { PresenceStore } from "./presence/presenceStore.ts";
import { StationFinder } from "./radio/stationFinder.ts";
import { RoomService } from "./room/roomService.ts";
import { RoomStore } from "./room/roomStore.ts";
import { Payroll } from "./shop/payroll.ts";
import { ShopService } from "./shop/shopService.ts";
import { ShopStore } from "./shop/shopStore.ts";
import { WageBook } from "./shop/wageBook.ts";
import { openDatabase } from "./storage/database.ts";
import { DeskListener } from "./talk/deskListener.ts";
import type { Stenographer } from "./talk/stenographer.ts";
import { TimerService } from "./timer/timerService.ts";
import { TimerStore } from "./timer/timerStore.ts";
import { WorkWatch } from "./work/workWatch.ts";

/** Enough to buy something on the first day, or nobody would find out what the shop is for. */
const FIRST_COINS = 400;

interface Setup {
  /** One for each team you connected before. On the first day there are none. */
  tools: Tool[];
  connector: Connector;
  stenographer: Stenographer;
  databaseFile: string;
  /** In the purse on the first day. */
  coins?: number;
}

export async function openOffice({ tools, connector, stenographer, databaseFile, coins = FIRST_COINS }: Setup): Promise<void> {
  /** Whatever was written down when there was only one computer, came from this one. */
  const thisComputer = connector.guide.here.source;
  const tailnet = await findTailnet();
  const door = new Doorkeeper(tailnet);
  const database = openDatabase(databaseFile);
  const log = new OfficeLog(database);
  const roster = new Roster(log);
  const switchboard = new Switchboard(roster);
  const board = new BoardService(roster, new NoteStore(database, thisComputer), switchboard);
  const cabinet = new CabinetService(roster, new RecommendationStore(database, thisComputer), log);
  const room = new RoomService(new RoomStore(database));
  const timer = new TimerService(new TimerStore(database), log);
  const meeting = new MeetingService(roster, switchboard);
  const presence = new PresenceService(new PresenceStore(database));
  const desks = new DeskListener(roster);
  const work = new WorkWatch(roster);
  const shop = new ShopService(new ShopStore(database, coins));
  const payroll = new Payroll(roster, timer, shop, new WageBook(database));
  const actions = new OfficeActions({ roster, switchboard, board, cabinet, room, shop, timer, meeting, presence, log, connector });

  const server = createServer((request, response) => {
    if (!door.isAddressedToOffice(request.headers)) {
      response.writeHead(403).end();
      return;
    }
    const answer = isForPicture(request) ? servePicture(roster, request, response) : serveStatic({ page: webDir, people: peopleDir }, request, response);
    answer.catch((error: unknown) => {
      console.error(error);
      response.destroy();
    });
  });
  attachOfficeSocket(server, door, { roster, board, cabinet, room, shop, work, timer, meeting, presence, stations: new StationFinder(), log, desks, stenographer, actions, connectGuide: connector.guide });

  server.on("error", (error: NodeJS.ErrnoException) => {
    console.error(error.code === "EADDRINUSE" ? `Port ${port} is taken. Is the office already open?` : error);
    process.exit(1);
  });
  server.listen(port, host, () => {
    log.writeOffice("The office opened");
    board.start();
    cabinet.start();
    timer.start();
    payroll.start();
    work.start();
    const present = tools.map(({ source }) => source.id);
    for (const tool of tools) switchboard.open(tool, room.halfFor(tool.source.id, null, present));
    console.log(`Threadquarters: http://${host}:${port}`);
    if (tailnet) console.log(`On your other devices: https://${tailnet.host} (set up once, see "On your phone" in README.md)`);
  });

  const close = () => {
    roster.stop();
    board.stop();
    timer.stop();
    work.stop();
    server.close();
    log.writeOffice("The office closed");
    database.close();
    process.exit(0);
  };
  process.on("SIGINT", close);
  process.on("SIGTERM", close);
}
