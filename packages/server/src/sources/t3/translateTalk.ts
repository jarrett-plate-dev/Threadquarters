import { picturesInWords, replacePictures, showPicture, type Activity, type AgentId, type AgentTalk, type Step, type Utterance, type Voice } from "@office/core";
import type { Album } from "./album.ts";
import { colleagueOf } from "./translateThread.ts";
import type { T3TurnItem } from "./wire.ts";
import { workOf } from "./workOfItem.ts";

/** How many of each. What you said and what they answered doesn't make way for what was said in between, or to helpers. */
const KEEP = { yours: 40, answers: 60, updates: 40, amongAgents: 200 };
type Kind = keyof typeof KEEP;
const KEEP_STEPS = 12;
const LONGEST_TEXT = 8_000;
const LONGEST_LABEL = 140;

type Pictures = Pick<Album, "attachment" | "file">;

/** What there is to see in one thread. */
export interface ThreadContents {
  /** Oldest first. */
  items: readonly T3TurnItem[];
  /** The turns that went well. */
  completedTurns: ReadonlySet<string>;
}

/** Turns what happened in one thread into who said what to whom. */
export function toTalk(agentId: AgentId, leadId: AgentId | null, { items, completedTurns }: ThreadContents, pictures: Pictures): AgentTalk {
  const answers = answersIn(items);
  const said: { words: Utterance; kind: Kind }[] = [];
  let now: Activity | null = null;
  for (const item of items) {
    const isUpdate = item.type === "assistant_message" && !answers.has(item.id);
    for (const words of listen(agentId, leadId, item, pictures)) {
      if (isUpdate && completedTurns.has(item.runId ?? "") && !hasPicture(words)) words.isOnTheWay = true;
      const { from, to } = words;
      said.push({ words, kind: from === "you" ? "yours" : isUpdate || from === "office" ? "updates" : to === "you" ? "answers" : "amongAgents" });
    }
    if (item.status === "running") now = describe(item) ?? now;
  }
  return { agentId, utterances: lastOfEach(said), now, steps: lastSteps(items) };
}

function lastOfEach(said: readonly { words: Utterance; kind: Kind }[]): Utterance[] {
  const left = { ...KEEP };
  return said
    .toReversed()
    .filter(({ kind }) => left[kind]-- > 0)
    .map(({ words }) => words)
    .reverse();
}

/** From the end, because a long thread has thousands of items and this happens several times a second. */
function lastSteps(items: readonly T3TurnItem[]): Step[] {
  const steps: Step[] = [];
  for (let index = items.length - 1; index >= 0 && steps.length < KEEP_STEPS; index--) {
    const item = items[index]!;
    const work = workOf(item);
    if (work) steps.unshift({ work, at: item.completedAt ?? item.startedAt ?? item.updatedAt });
  }
  return steps;
}

/**
 * What an agent wants you to read, by T3's own rule: the last thing it said in each turn, and the
 * last thing before each message of yours. The rest was said along the way.
 */
function answersIn(items: readonly T3TurnItem[]): Set<string> {
  const answers = new Set<string>();
  let last: T3TurnItem | null = null;
  const keepLast = () => last && answers.add(last.id);
  for (const item of items) {
    if (item.type === "user_message" && item.createdBy === "user") keepLast();
    if (item.type !== "assistant_message" || !item.text?.trim()) continue;
    if (last?.runId !== item.runId) keepLast();
    last = item;
  }
  keepLast();
  return answers;
}

const hasPicture = ({ text }: Utterance): boolean => picturesInWords(text) !== text;

function listen(me: AgentId, leadId: AgentId | null, item: T3TurnItem, pictures: Pictures): Utterance[] {
  const say = (from: Voice, to: Voice, written: string | null | undefined, { at = item.startedAt ?? item.updatedAt, part = "", along = [] as string[] } = {}): Utterance[] => {
    // Shortened before the pictures come in, or it could cut one in half.
    const words = linkPictures(shorten((written ?? "").trim(), LONGEST_TEXT), item.id, pictures);
    const text = [words, ...along].filter(Boolean).join("\n\n");
    // A tool that reports back is news for them, not for you.
    return text ? [{ id: item.id + part, at, from, to, text, streaming: item.streaming === true, isOnTheWay: from === "office" }] : [];
  };
  const along = attached(item, pictures);

  switch (item.type) {
    case "assistant_message":
      return say(me, leadId ?? "you", item.text, { along });
    case "user_message":
      return say(speakerOf(me, leadId, item), me, item.text, { along });
    case "user_input_request":
      return say(me, "you", item.questions?.map(({ question, options }) => [question, ...(options ?? []).map(({ label }) => `- ${label}`)].join("\n")).join("\n\n"));
    case "approval_request":
      return say(me, "you", "I need your permission for something. You can give it in T3 Code.");
    case "proposed_plan":
      return say(me, "you", item.markdown);
    case "notification":
      return say("office", me, item.summary);
    case "subagent": {
      if (!item.childThreadId) return [];
      const helper = colleagueOf(me, item.childThreadId);
      return [
        ...say(me, helper, item.prompt, { part: ":order" }),
        ...say(helper, me, item.result, { at: item.completedAt ?? item.updatedAt, part: ":result" }),
      ];
    }
    default:
      return [];
  }
}

/** An agent shows a picture by writing its path. What the office can't get at stays as it is, and then the page shows its name. */
const linkPictures = (text: string, itemId: string, pictures: Pictures): string =>
  replacePictures(text, ({ name, address }, whole) => {
    const door = pictures.file(address, itemId);
    return door === null ? whole : showPicture(name || nameIn(address), door);
  });

/** What was sent along with it. */
const attached = ({ attachments }: T3TurnItem, pictures: Pictures): string[] =>
  (attachments ?? []).filter(({ type }) => type === "image").map(({ id, name }) => showPicture(name ?? "Picture", pictures.attachment(id)));

const nameIn = (path: string): string => path.split(/[\\/]/).at(-1)!;

/** T3 calls everything an agent is told a "user message", whoever said it. */
function speakerOf(me: AgentId, leadId: AgentId | null, item: T3TurnItem): Voice {
  if (item.senderThreadId) return colleagueOf(me, item.senderThreadId);
  if (item.createdBy === "user") return "you";
  return leadId ?? "office";
}

/** Null for what isn't work, such as a message from you. */
export function describe(item: T3TurnItem): Activity | null {
  const at = item.startedAt ?? item.updatedAt;
  const doing = (kind: Activity["kind"], label: string | null | undefined): Activity => ({
    kind,
    label: shorten((label || "…").replace(/\s+/g, " ").trim(), LONGEST_LABEL),
    at,
  });
  switch (item.type) {
    case "command_execution":
      // Whole scripts come in as one command. The first line says enough.
      return doing("command", typeof item.input === "string" ? item.input.trim().split("\n", 1)[0] : null);
    case "file_change":
      return doing("edit", item.fileName?.split(/[\\/]/).at(-1));
    case "file_search":
    case "web_search":
      return doing("search", item.pattern ?? item.title);
    case "dynamic_tool":
      return doing("tool", item.toolName ?? item.title);
    case "subagent":
      return doing("helper", item.title);
    case "reasoning":
      return doing("thinking", item.text);
    case "assistant_message":
      return doing("writing", item.text);
    default:
      return null;
  }
}

export function shorten(text: string, longest: number): string {
  return text.length > longest ? `${text.slice(0, longest - 1)}…` : text;
}
