import type { Agent, AgentId, Project } from "./agent.ts";
import type { Away } from "./away.ts";
import type { Card, Destination } from "./board.ts";
import type { Recommendation, Verdict } from "./cabinet.ts";
import type { LogEntry, LogPage } from "./log.ts";
import type { Aside, Report } from "./meeting.ts";
import type { Model, WorkOrder } from "./order.ts";
import type { Station } from "./radio.ts";
import type { Half, Hole, Placement, Room } from "./room.ts";
import type { GoodId, LookPart, Pay, ShopState } from "./shop.ts";
import type { DeskTalk } from "./talk.ts";
import type { TimerKind, TimerState } from "./timer.ts";
import type { WorkList } from "./work.ts";

export const OFFICE_SOCKET_PATH = "/office";

export type SourceState = "connecting" | "connected" | "offline";

/** One team: everybody that one tool runs on one computer. They all share the office, each team on its own side. */
export interface SourceStatus {
  source: string;
  /** What it says on the team's door: "Mac". */
  place: string;
  /** The tool in full: "T3 Code on Mac". */
  label: string;
  /** Theirs for good. A third team has to share. */
  half: Half;
  state: SourceState;
  /** Plain words for the user when something is wrong. */
  problem: string | null;
  /** The tool no longer accepts the office's key, so only connecting again helps. */
  needsConnecting: boolean;
}

/** How to let agents in here, in the words of the tool that runs them. */
export interface ConnectGuide {
  /** What you connect: "T3 Code". */
  tool: string;
  /** The team on the computer the office itself runs on. For that one a single click is enough. */
  here: { source: string; place: string; about: string };
  /** For the terminal of another computer. It prints the link the office asks for. */
  command: string;
  /** What has to be in place over there first. */
  needs: string;
}

/** Server to browser. */
export type ServerMessage =
  /** Everything at once, on every connection. */
  | {
      type: "welcome";
      agents: Agent[];
      sources: SourceStatus[];
      projects: Project[];
      models: Model[];
      cards: Card[];
      recommendations: Recommendation[];
      room: Room;
      shop: ShopState;
      work: WorkList;
      timer: TimerState;
      asides: Aside[];
      away: Away | null;
      connectGuide: ConnectGuide;
      log: LogPage;
    }
  | { type: "agent-present"; agent: Agent }
  | { type: "agent-left"; id: AgentId }
  | { type: "source-status"; status: SourceStatus }
  | { type: "projects"; projects: Project[] }
  | { type: "models"; models: Model[] }
  | { type: "cards"; cards: Card[] }
  | { type: "recommendations"; recommendations: Recommendation[] }
  | { type: "room"; room: Room }
  | { type: "shop"; shop: ShopState }
  /** Somebody has just earned something. */
  | { type: "paid"; pay: Pay }
  | { type: "work"; work: WorkList }
  | { type: "timer"; timer: TimerState }
  | { type: "asides"; asides: Aside[] }
  | { type: "away"; away: Away | null }
  | { type: "log-entry"; entry: LogEntry }
  | { type: "talk"; talk: DeskTalk }
  /** All you have said into the microphone so far. The last words can still change. */
  | { type: "heard"; dictation: number; text: string }
  | { type: "dictated"; requestId: number; text: string }
  | { type: "answer"; requestId: number; problem: string | null }
  | { type: "log-page"; requestId: number; page: LogPage }
  | { type: "report"; requestId: number; report: Report }
  | { type: "branches"; requestId: number; branches: string[] }
  | { type: "stations"; requestId: number; stations: Station[] };

/** Everything you can change from inside the office. */
export type OfficeAction =
  | { do: "ask"; agentId: AgentId; text: string }
  /** Where it stands, in its own words. Doesn't interrupt it, but costs as much as any question. */
  | { do: "ask-aside"; agentId: AgentId }
  /** With `start`, an agent begins on it right away. */
  | { do: "add-note"; source: string; text: string; projectId: string | null; order: WorkOrder; start: boolean }
  | { do: "move-card"; cardId: string; to: Destination }
  | { do: "review"; recommendationId: string; verdict: Verdict }
  /** Lets the agents of the computer the office runs on in, or back in with a new key. They get the half you ask for, if nobody has it. */
  | { do: "connect-this-computer"; half: Half | null }
  /** The same for another computer. */
  | { do: "connect-computer"; place: string; link: string; half: Half | null }
  | RoomAction
  | { do: "start-timer"; kind: TimerKind; minutes: number; about: string | null }
  | { do: "extend-timer"; minutes: number }
  /** Also puts one away that is over. */
  | { do: "stop-timer" }
  /** You have seen what happened while you were away. */
  | { do: "close-away" };

/** What only changes how the room looks. */
export type RoomAction =
  | { do: "move-furniture"; piece: string; to: Placement }
  /** Everything back to where it always stood. */
  | { do: "put-furniture-back" }
  | { do: "break-wall"; hole: Hole }
  /** Without a hole, all of them. */
  | { do: "repair-wall"; holeId: string | null }
  | { do: "buy"; good: GoodId }
  /** Something you bought before. Null for the way the office was built. */
  | { do: "use-look"; part: LookPart; good: GoodId | null };

/** Browser to server. */
export type ClientMessage =
  /** You are doing something. */
  | { type: "here" }
  /** Which desk you are standing at, if any. */
  | { type: "listen"; leadId: AgentId | null }
  | { type: "act"; requestId: number; action: OfficeAction }
  | { type: "read-log"; requestId: number; before: number | null; agentId: AgentId | null }
  /** Where an agent stands, read from what it did. Free. */
  | { type: "read-report"; requestId: number; agentId: AgentId }
  | { type: "read-branches"; requestId: number; source: string; projectId: string }
  /** Radio stations, by name or by what they play. */
  | { type: "find-stations"; requestId: number; words: string }
  /** You start talking. The sound follows in binary messages, and the answer comes when you are done. */
  | { type: "dictate"; requestId: number }
  /** You are done talking. Without `keep`, nobody wants the words any more. */
  | { type: "stop-dictating"; keep: boolean };
