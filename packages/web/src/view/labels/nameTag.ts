import type { Activity, Agent, WorkKind } from "@office/core";
import { CSS2DObject } from "three/addons/renderers/CSS2DRenderer.js";
import { describeActivity } from "../../shared/activityWords.ts";
import { STATE_COLORS, STATE_WORDS } from "../../shared/stateColors.ts";
import { WORK_WORDS } from "../../shared/workWords.ts";
import "./labels.css";

const LONGEST_BUBBLE = 150;

interface Told {
  /** What they are at this moment, when you stand close enough to know. */
  now: Activity | null;
  kind: WorkKind | null;
  words: string | null;
  /** Null when there is only one team. */
  teamColor: string | null;
  /** You see only what they say. */
  isBubbleOnly: boolean;
}

/** What floats above somebody's head: their name, how it is going, and what they just said. */
export class NameTag {
  readonly object: CSS2DObject;
  readonly #bubble = element("p", "bubble");
  readonly #name = element("strong", "tag-name");
  readonly #detail = element("span", "tag-detail");
  readonly #dot = element("i", "tag-dot");
  readonly #tag = element("div", "tag");

  constructor() {
    const root = element("div", "over-head");
    const words = element("div", "tag-words");
    words.append(this.#name, this.#detail);
    this.#tag.append(this.#dot, words);
    root.append(this.#bubble, this.#tag);
    this.object = new CSS2DObject(root);
    this.object.center.set(0.5, 1);
  }

  show(agent: Agent, { now, kind, words, teamColor, isBubbleOnly }: Told): void {
    const isLead = agent.leadId === null;
    setText(this.#name, agent.name);
    setText(this.#detail, now ? describeActivity(now) : isLead ? detailOf(agent, kind) : "");
    this.#tag.classList.toggle("is-helper", !isLead);
    this.#tag.classList.toggle("is-away", isBubbleOnly);
    this.#tag.style.borderLeftColor = teamColor ?? "transparent";
    this.#dot.style.background = STATE_COLORS[agent.state];
    setText(this.#bubble, words === null ? "" : shorten(words));
  }
}

function detailOf({ state, project }: Agent, kind: WorkKind | null): string {
  if (state !== "working") return STATE_WORDS[state];
  return kind ? WORK_WORDS[kind] : (project ?? "");
}

/** The first paragraph, without the signs of Markdown. The whole story is in the conversation. */
function shorten(text: string): string {
  const [first = ""] = text.replace(/```[\s\S]*?(```|$)/g, "").trim().split(/\n\s*\n/, 1);
  const plain = first.replace(/[*`#>]|\]\([^)]*\)|\[/g, "").replace(/\s+/g, " ").trim();
  return plain.length > LONGEST_BUBBLE ? `${plain.slice(0, LONGEST_BUBBLE - 1).trimEnd()}…` : plain;
}

function element(tag: string, className: string): HTMLElement {
  const made = document.createElement(tag);
  made.className = className;
  return made;
}

/** Called every frame, so it only touches the page when something changed. */
function setText(target: HTMLElement, text: string): void {
  if (target.textContent !== text) target.textContent = text;
}
