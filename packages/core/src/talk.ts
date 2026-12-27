import type { AgentId } from "./agent.ts";
import type { WorkKind } from "./work.ts";

/** How sound from your microphone travels: 16 bits, one channel, and this many samples a second. */
export const DICTATION_RATE = 16_000;

/** "you" is the user. "office" is a tool reporting back, such as a finished background command. */
export type Voice = AgentId | "you" | "office";

export interface Utterance {
  id: string;
  at: string;
  from: Voice;
  to: Voice;
  /** Markdown. Pictures are in there too, see pictures.ts. */
  text: string;
  /** Still being written. */
  streaming: boolean;
  /** Said along the way to an answer that has come since. The page folds it away. */
  isOnTheWay: boolean;
}

export type ActivityKind = "command" | "edit" | "search" | "tool" | "thinking" | "writing" | "helper";

export interface Activity {
  kind: ActivityKind;
  label: string;
  at: string;
}

/** Something an agent did, if that was one of the kinds of work with a place of their own. */
export interface Step {
  work: WorkKind;
  at: string;
}

/** What one agent hears, says and does. */
export interface AgentTalk {
  agentId: AgentId;
  /** Oldest first. */
  utterances: Utterance[];
  /** What it is busy with this moment. */
  now: Activity | null;
  /** The last things it did, the oldest first. */
  steps: Step[];
}

/** One side of what is going on at a desk. */
export interface Conversation {
  /** Oldest first. */
  utterances: Utterance[];
  now: Activity | null;
}

/** What goes on between the lead and one helper. */
export interface HelperTalk extends Conversation {
  id: AgentId;
  name: string;
}

/** What is said around one desk. What you and the lead say to each other is kept apart from the helpers, or you couldn't find it. */
export interface DeskTalk extends Conversation {
  leadId: AgentId;
  /** Who came first is first. Those who have left are still in here. */
  helpers: HelperTalk[];
}

/** What one of them says and does, for whoever stands beside the desk. */
export const partOf = (talk: DeskTalk, id: AgentId): Conversation | undefined => (id === talk.leadId ? talk : talk.helpers.find((helper) => helper.id === id));
