import type { ReadonlySignal, Signal } from "@preact/signals";
import type { AgentId, OfficeAction, Report, Station } from "@office/core";
import { createContext } from "preact";
import { useContext, useState } from "preact/hooks";
import type { OfficeSocket } from "../link/officeSocket.ts";
import type { OfficeStore } from "../link/officeStore.ts";
import type { TeamMarks } from "../shared/teamLook.ts";
import type { Focus } from "../simulation/focus.ts";
import type { CardMoves } from "./board/cardMoves.ts";

/** What you can do with your hands and feet from where you stand. */
export interface AtHand {
  /** What you could pick up: "couch". */
  piece: string | null;
  /** What you could repair. */
  broken: "wall" | "window" | null;
  /** Your revolver is out. */
  isArmed: boolean;
  /** Whether somebody is in front of your feet, or of your revolver when that is out. */
  hasTarget: boolean;
  holding: { name: string; fits: boolean } | null;
  /** Somebody's computer: beside you, or in your arms already. */
  computer: "near" | "held" | null;
  /** The desk beside you, if you could do something about that. */
  desk: "whole" | "burning" | null;
  /** Something to do yourself, or a pet. "get up" once you do it. */
  usable: { name: string; how: "use" | "stroke" | "get up" } | null;
}

export interface Hands {
  atHand: ReadonlySignal<AtHand>;
  pickUp: () => void;
  turn: () => void;
  putDown: () => void;
  /** What you hold goes back to where it was. */
  letGo: () => void;
  kick: () => void;
  repair: () => void;
  /** Takes your revolver out, or puts it away. */
  draw: () => void;
  fire: () => void;
  grabComputer: () => void;
  /** Wherever you look. */
  throwComputer: () => void;
  putComputerBack: () => void;
  /** Sets the desk beside you on fire. */
  lightDesk: () => void;
  putOutFire: () => void;
  /** Whatever is `usable`, or stops doing it. */
  use: () => void;
}

/** What is known about somebody's work. With a problem, the report is an older one or missing. */
export interface Reading {
  report: Report | null;
  problem: string | null;
}

export interface Speech {
  agentId: AgentId;
  words: string;
}

/** The meeting you called. It goes on without you looking, until you end it or walk away. */
export interface Meeting {
  /** Whoever came, those who need you first. Empty when there is no meeting. */
  people: ReadonlySignal<AgentId[]>;
  readings: ReadonlySignal<ReadonlyMap<AgentId, Reading>>;
  speaking: ReadonlySignal<Speech | null>;
  /** One team, or everybody. */
  call: (source: string | null) => void;
  end: () => void;
}

export interface Boxer {
  agentId: AgentId;
  name: string;
  /** What they stand for: "Tabs". */
  says: string | null;
  /** Out of a hundred. */
  health: number;
}

/** One fight. */
export interface Bout {
  /** May be empty. */
  question: string;
  /** Red and blue. */
  boxers: readonly [Boxer, Boxer];
  phase: string;
  /** Null until somebody is right. */
  winner: 0 | 1 | null;
  isOn: boolean;
}

/** Two agents who settle something in the ring. Only for fun. */
export interface FightNights {
  /** The one that is on, or the result of the last one until you close it. */
  bout: ReadonlySignal<Bout | null>;
  /** False when one of them isn't there any more. */
  start: (red: AgentId, blue: AgentId, question: string) => boolean;
  rematch: () => void;
  close: () => void;
}

/** The radio by the couch, as this device plays it. */
export interface RadioSet {
  /** The one it is on, or was the last time. */
  station: ReadonlySignal<Station>;
  /** "silent" when a station doesn't come through. */
  reception: ReadonlySignal<"off" | "tuning" | "playing" | "silent">;
  /** From 0 to 1. */
  volume: Signal<number>;
  canSetVolume: boolean;
  /** Stations you looked up yourself, the last one first. */
  found: ReadonlySignal<Station[]>;
  turnOn: (station: Station) => void;
  turnOff: () => void;
}

/** Talking instead of typing, into one box at a time. */
export interface Dictation {
  /** False in a browser that has no microphone for a page. */
  isPossible: boolean;
  phase: ReadonlySignal<"off" | "opening" | "listening" | "writing">;
  /** How loud you are, from 0 to 1. */
  loudness: ReadonlySignal<number>;
  problem: ReadonlySignal<string | null>;
  /** `write` gets all you have said so far, each time there is more. */
  start: (write: (words: string) => void) => void;
  /** Done once your last words are written down. */
  finish: () => Promise<void>;
  /** Stops at once. What isn't written down yet is lost. */
  drop: () => void;
}

/** What every screen can use. */
export interface Office {
  store: OfficeStore;
  marks: ReadonlySignal<TeamMarks>;
  socket: OfficeSocket;
  focus: Signal<Focus>;
  withinReach: ReadonlySignal<Focus | null>;
  hands: Hands;
  meeting: Meeting;
  radio: RadioSet;
  fights: FightNights;
  dictation: Dictation;
  /** To the next agent who needs you. */
  goToWhoNeedsYou: () => void;
  /** What went wrong with something you did in the room. Goes away by itself. */
  notice: ReadonlySignal<string | null>;
  /** Leads still walking to the board with their note. */
  notesOnTheWay: ReadonlySignal<AgentId[]>;
  cardMoves: CardMoves;
  muted: Signal<boolean>;
  /** Your thumb on a touch screen, while you walk with it. */
  push: ReadonlySignal<Record<"from" | "to", { x: number; y: number }> | null>;
  /** Text you typed and didn't send, so closing a screen never loses it. */
  drafts: Map<string, string>;
}

export const OfficeContext = createContext<Office | null>(null);

export function useOffice(): Office {
  const office = useContext(OfficeContext);
  if (!office) throw new Error("This screen is not inside an office.");
  return office;
}

/** Runs an action and keeps track of how it went, for the button you pressed. */
export function useAction(): { run: (action: OfficeAction) => Promise<boolean>; isBusy: boolean; problem: string | null } {
  const { socket } = useOffice();
  const [state, setState] = useState<{ isBusy: boolean; problem: string | null }>({ isBusy: false, problem: null });
  const run = async (action: OfficeAction) => {
    setState({ isBusy: true, problem: null });
    try {
      await socket.act(action);
      setState({ isBusy: false, problem: null });
      return true;
    } catch (error) {
      setState({ isBusy: false, problem: messageOf(error) });
      return false;
    }
  };
  return { run, ...state };
}

export const messageOf = (error: unknown): string => (error instanceof Error ? error.message : "That didn't work.");
