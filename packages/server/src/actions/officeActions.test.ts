import { DatabaseSync } from "node:sqlite";
import { beforeEach, describe, expect, it } from "vitest";
import { AS_BUILT, USUAL_ORDER, type OfficeAction } from "@office/core";
import { Roster } from "../agents/roster.ts";
import { Switchboard } from "../agents/switchboard.ts";
import { BoardService } from "../board/boardService.ts";
import { NoteStore } from "../board/noteStore.ts";
import { CabinetService } from "../cabinet/cabinetService.ts";
import { RecommendationStore } from "../cabinet/recommendationStore.ts";
import { OfficeLog } from "../log/officeLog.ts";
import { MeetingService } from "../meeting/meetingService.ts";
import { PresenceService } from "../presence/presenceService.ts";
import { PresenceStore } from "../presence/presenceStore.ts";
import { RoomService } from "../room/roomService.ts";
import { RoomStore } from "../room/roomStore.ts";
import { ShopService } from "../shop/shopService.ts";
import { ShopStore } from "../shop/shopStore.ts";
import { FakeCommands, FakeSource, PROJECT, anAgent } from "../testing/fakes.ts";
import { TimerService } from "../timer/timerService.ts";
import { TimerStore } from "../timer/timerStore.ts";
import { OfficeActions } from "./officeActions.ts";

let source: FakeSource;
let commands: FakeCommands;
let here: { source: FakeSource; commands: FakeCommands };
let mac: { source: FakeSource; commands: FakeCommands };
let board: BoardService;
let cabinet: CabinetService;
let room: RoomService;
let timer: TimerService;
let roster: Roster;
let log: OfficeLog;
let actions: OfficeActions;

beforeEach(() => {
  const database = new DatabaseSync(":memory:");
  source = new FakeSource();
  commands = new FakeCommands();
  log = new OfficeLog(database);
  here = { source: new FakeSource("here"), commands: new FakeCommands() };
  mac = { source: new FakeSource("mac"), commands: new FakeCommands() };
  roster = new Roster(log);
  const switchboard = new Switchboard(roster);
  board = new BoardService(roster, new NoteStore(database, source.id), switchboard);
  cabinet = new CabinetService(roster, new RecommendationStore(database, source.id), log);
  room = new RoomService(new RoomStore(database));
  timer = new TimerService(new TimerStore(database), log);
  const meeting = new MeetingService(roster, switchboard);
  const presence = new PresenceService(new PresenceStore(database));
  const guide = { tool: "Fake tool", here: { source: "here", place: "Desk", about: "" }, command: "", needs: "" };
  const connector = { guide, connectHere: async () => here, connect: async () => mac };
  actions = new OfficeActions({ roster, switchboard, board, cabinet, room, shop: new ShopService(new ShopStore(database, 100)), timer, meeting, presence, log, connector });
  board.start();
  board.stop();
  cabinet.start();
  switchboard.open({ source, commands }, "left");
  source.tell.projects([PROJECT]);
});

type AddNote = Extract<OfficeAction, { do: "add-note" }>;
const addNote = (note: Partial<AddNote>): AddNote => ({
  do: "add-note", source: "fake", text: "Sort by price", projectId: PROJECT.id, order: USUAL_ORDER, start: false, ...note,
});

const lastLine = () => log.page().entries[0]!;
const columns = () => Object.fromEntries(board.cards().map(({ title, column }) => [title, column]));
const now = () => new Date().toISOString();

describe("asking", () => {
  it("reaches the agent and is written down", async () => {
    source.tell.replaced([anAgent()]);
    await actions.run({ do: "ask", agentId: "t:1", text: "Run the tests" });
    expect(commands.done).toEqual(["ask t:1: Run the tests"]);
    expect(lastLine()).toMatchObject({ who: "you", agentId: "t:1", text: "asked: Run the tests" });
  });

  it("goes to the lead when a helper can't be reached", async () => {
    source.tell.replaced([anAgent(), anAgent({ id: "t:2", leadId: "t:1", reachable: false })]);
    await actions.run({ do: "ask", agentId: "t:2", text: "Hurry" });
    expect(commands.done).toEqual(["ask t:1: Hurry"]);
  });

  it("shows in the log what was tried and that it failed", async () => {
    source.tell.replaced([anAgent()]);
    commands.problem = "T3 Code is closed.";
    await expect(actions.run({ do: "ask", agentId: "t:1", text: "Hello" })).rejects.toThrow("T3 Code is closed.");
    const [failure, attempt] = log.page().entries;
    expect(attempt!.text).toBe("asked: Hello");
    expect(failure).toMatchObject({ who: "office", text: "That didn't work: T3 Code is closed." });
  });
});

describe("the board", () => {
  it("keeps a note until an agent starts on it", async () => {
    await actions.run(addNote({}));
    expect(columns()).toEqual({ "Sort by price": "backlog" });
    await actions.run({ do: "move-card", cardId: board.cards()[0]!.id, to: "in-progress" });
    expect(commands.done).toEqual(["start shop: Sort by price"]);
    expect(columns()).toEqual({});
  });

  it("remembers which model and which place you picked", async () => {
    await actions.run(addNote({ order: { model: "large", effort: "high", worktree: { from: "main", branch: null } } }));
    await actions.run({ do: "move-card", cardId: board.cards()[0]!.id, to: "in-progress" });
    expect(commands.done).toEqual(["start shop with large in a worktree from main: Sort by price"]);
  });

  it("keeps the note when the agent can't be started", async () => {
    commands.problem = "No more runs today.";
    await expect(actions.run(addNote({ start: true }))).rejects.toThrow();
    expect(columns()).toEqual({ "Sort by price": "backlog" });
  });

  it("refuses a project it doesn't know", async () => {
    await expect(actions.run(addNote({ projectId: "--help", start: true }))).rejects.toThrow(/project/);
    expect(commands.done).toEqual([]);
  });

  it("parks, signs off and archives agents", async () => {
    source.tell.replaced([anAgent({ state: "finished" })]);
    await actions.run({ do: "move-card", cardId: "agent:t:1", to: "backlog" });
    expect(columns()).toEqual({ "Fix the form": "backlog" });
    await actions.run({ do: "move-card", cardId: "agent:t:1", to: "today" });
    await actions.run({ do: "move-card", cardId: "agent:t:1", to: "archive" });
    expect(commands.done).toEqual(["sign off t:1", "archive t:1"]);
  });
});

it("lets you clear away a note of a computer that isn't connected, but not start it", async () => {
  const database = new DatabaseSync(":memory:");
  const roster = new Roster(new OfficeLog(database));
  const later = new BoardService(roster, new NoteStore(database, source.id), new Switchboard(roster));
  later.start();
  later.stop();
  const cardId = later.addNote({ source: "mac", text: "Sort by price", projectId: PROJECT.id, order: USUAL_ORDER });
  await expect(later.move(cardId, "in-progress")).rejects.toThrow();
  await later.move(cardId, "archive");
  expect(later.cards()).toEqual([]);
});

describe("this computer", () => {
  it("comes in with one click, and a second one changes nothing", async () => {
    await expect(actions.run(addNote({ source: "here", projectId: null }))).rejects.toThrow(/isn't connected/);
    await actions.run({ do: "connect-this-computer", half: "right" });
    expect(lastLine()).toMatchObject({ who: "you", text: "connected this computer" });
    await actions.run({ do: "connect-this-computer", half: null });
    expect(roster.statuses().map(({ source, half }) => [source, half])).toEqual([["fake", "left"], ["here", "right"]]);
    await actions.run(addNote({ source: "here", projectId: null }));
    expect(board.cards().map((card) => card.source)).toEqual(["here"]);
  });
});

describe("a second computer", () => {
  const SECRET = "https://mac.example/pair#token=SECRET";
  const connect = () => actions.run({ do: "connect-computer", place: "Mac", link: SECRET, half: null });

  it("comes in when you connect it, and its link stays out of the log", async () => {
    await expect(actions.run(addNote({ source: "mac", projectId: null }))).rejects.toThrow(/isn't connected/);
    await connect();
    await connect();
    await actions.run(addNote({ source: "mac", projectId: null }));
    expect(board.cards().map((card) => card.source)).toEqual(["mac"]);
    expect(JSON.stringify(log.page())).not.toContain("SECRET");
  });

  it("gets its own orders", async () => {
    await connect();
    mac.source.tell.projects([{ ...PROJECT, source: "mac" }]);
    mac.source.tell.replaced([anAgent({ id: "mac:1", source: "mac" })]);
    source.tell.replaced([anAgent()]);
    await actions.run({ do: "ask", agentId: "mac:1", text: "Run the tests" });
    await actions.run(addNote({ source: "mac", start: true }));
    expect(mac.commands.done).toEqual(["ask mac:1: Run the tests", "start shop: Sort by price"]);
    expect(commands.done).toEqual([]);
    expect(lastLine()).toMatchObject({ source: "mac" });
  });

  it("doesn't take a project of the other one", async () => {
    await connect();
    await expect(actions.run(addNote({ source: "mac" }))).rejects.toThrow(/project/);
  });
});

describe("the filing cabinet", () => {
  const finishWith = async (reply: string) => {
    source.replies.set("t:1", reply);
    source.tell.replaced([anAgent()]);
    source.tell.changed(anAgent({ state: "finished", since: now() }));
    await new Promise((resolve) => setTimeout(resolve, 5));
  };

  it("files what an agent recommends when its turn ends, once", async () => {
    await finishWith("Done.\n\n## Next steps\n\n- Add a test for refused cards.");
    source.tell.changed(anAgent());
    await finishWith("Done again.\n\n## Next steps\n\n- Add a test for refused cards.");
    expect(cabinet.open().map(({ text }) => text)).toEqual(["Add a test for refused cards."]);
  });

  it("turns a recommendation into a note, or tells the agent to go ahead", async () => {
    await finishWith("## Next steps\n\n- Add a test for refused cards.\n- Tidy up the old forms.");
    const [first, second] = cabinet.open();
    await actions.run({ do: "review", recommendationId: first!.id, verdict: "board" });
    await actions.run({ do: "review", recommendationId: second!.id, verdict: "agent" });
    expect(columns()).toMatchObject({ [first!.text]: "backlog" });
    expect(commands.done[0]).toContain(second!.text);
    expect(cabinet.open()).toEqual([]);
  });

  it("keeps the recommendation when the agent can't be told", async () => {
    await finishWith("## Next steps\n\n- Add a test for refused cards.");
    commands.problem = "T3 Code is closed.";
    await expect(actions.run({ do: "review", recommendationId: cabinet.open()[0]!.id, verdict: "agent" })).rejects.toThrow();
    expect(cabinet.open()).toHaveLength(1);
  });
});

describe("the office itself", () => {
  it("is rearranged and kicked in without a line in the log", async () => {
    const lines = log.page().entries.length;
    await actions.run({ do: "move-furniture", piece: "couch", to: { x: 1, z: 2, facing: 0 } });
    await actions.run({ do: "break-wall", hole: { id: "left:1", wall: "left", along: 1, shape: "person" } });
    expect(room.now()).toMatchObject({ moved: { couch: { x: 1 } }, holes: [{ id: "left:1" }] });
    await actions.run({ do: "repair-wall", holeId: null });
    await actions.run({ do: "put-furniture-back" });
    expect(room.now()).toEqual(AS_BUILT);
    expect(log.page().entries).toHaveLength(lines);
  });

  it("writes down what you focus on, but not that you put a rung timer away", async () => {
    await actions.run({ do: "start-timer", kind: "focus", minutes: 25, about: "The checkout" });
    expect(lastLine()).toMatchObject({ who: "you", source: null, text: "started focusing for 25 min: The checkout" });
    await actions.run({ do: "stop-timer" });
    expect(lastLine().text).toBe("stopped focusing");
    await actions.run({ do: "stop-timer" });
    expect(log.page().entries[1]!.text).toBe("started focusing for 25 min: The checkout");
    timer.stop();
  });
});
