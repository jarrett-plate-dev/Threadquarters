import type { Agent, AgentId, AgentTalk, Step, WorkKind, WorkList } from "@office/core";
import type { Roster } from "../agents/roster.ts";
import { Topic } from "../shared/topic.ts";

/** Everybody reads a little while they build. What most of the last steps were is what they are at. */
const STEPS_THAT_COUNT = 6;
/** Nobody walks up and down between the shelves and the workbench. */
const STAY_AT_LEAST_MS = 45_000;
/** Somebody who has only been thinking for this long, does that at their own desk. */
const BACK_TO_DESK_AFTER_MS = 4 * 60_000;
const LOOK_EVERY_MS = 5_000;
/** You may only be reloading the page. */
const CLOSE_AFTER_MS = 5 * 60_000;

interface Watched {
  stop: () => void;
  /** When they began, as far as it has to do with what they are at now. */
  from: string;
  latest: AgentTalk | null;
  kind: WorkKind | null;
  since: number;
}

/**
 * Keeps an eye on everybody who is working, and knows who is looking something up, who is building
 * and who is testing. Only while somebody looks at the office, because it means reading along with them all.
 */
export class WorkWatch {
  readonly changed = new Topic<WorkList>();
  readonly #roster: Roster;
  readonly #watched = new Map<AgentId, Watched>();
  #look: NodeJS.Timeout | null = null;
  #viewers = 0;
  #closing: NodeJS.Timeout | null = null;

  constructor(roster: Roster) {
    this.#roster = roster;
  }

  start(): void {
    this.#roster.arrivedOrChanged.subscribe((agent) => {
      if (this.#look) this.#heed(agent);
    });
    this.#roster.left.subscribe((id) => this.#forget(id));
  }

  stop(): void {
    if (this.#closing) clearTimeout(this.#closing);
    this.#shut();
  }

  /** Tells what everybody is at whenever that changes, until the returned function is called. */
  watch(onChange: (work: WorkList) => void): () => void {
    const unsubscribe = this.changed.subscribe(onChange);
    this.#viewers++;
    if (this.#closing) clearTimeout(this.#closing);
    this.#closing = null;
    if (!this.#look) this.#open();
    return () => {
      unsubscribe();
      this.#viewers--;
      if (this.#viewers === 0) this.#closing = setTimeout(() => this.#shut(), CLOSE_AFTER_MS);
    };
  }

  #open(): void {
    // Also when nothing happens: a test that runs for ten minutes says nothing for ten minutes.
    this.#look = setInterval(() => {
      this.#heedEverybody();
      this.#lookAround();
    }, LOOK_EVERY_MS);
    this.#heedEverybody();
  }

  #shut(): void {
    if (this.#look) clearInterval(this.#look);
    this.#look = null;
    for (const { stop } of this.#watched.values()) stop();
    this.#watched.clear();
  }

  #heedEverybody(): void {
    for (const agent of this.#roster.inTheRoom()) this.#heed(agent);
  }

  list(): WorkList {
    return Object.fromEntries([...this.#watched].flatMap(([id, { kind }]) => (kind ? [[id, kind]] : [])));
  }

  #heed({ id, state, since }: Agent): void {
    if (state !== "working") return this.#forget(id);
    const known = this.#watched.get(id);
    if (known) {
      known.from = since;
      return;
    }
    // Their team may still have to connect. The next look around tries again.
    const source = this.#roster.sourceOf(id);
    if (!source) return;
    const watched: Watched = { stop: () => {}, from: since, latest: null, kind: null, since: 0 };
    this.#watched.set(id, watched);
    watched.stop = source.follow(id, (talk) => {
      watched.latest = talk;
      this.#lookAround();
    });
  }

  #forget(id: AgentId): void {
    const watched = this.#watched.get(id);
    if (!watched) return;
    watched.stop();
    this.#watched.delete(id);
    if (watched.kind) this.changed.publish(this.list());
  }

  #lookAround(): void {
    const now = Date.now();
    let isNews = false;
    for (const watched of this.#watched.values()) {
      const kind = watched.latest && kindOf(watched.latest, watched.from, now);
      if (kind === watched.kind || (watched.kind !== null && now - watched.since < STAY_AT_LEAST_MS)) continue;
      Object.assign(watched, { kind, since: now });
      isNews = true;
    }
    if (isNews) this.changed.publish(this.list());
  }
}

/** What somebody is busy with, by what they did last. What they did before `from` was for something else. */
export function kindOf({ steps, now }: Pick<AgentTalk, "steps" | "now">, from: string, time: number): WorkKind | null {
  const recent = steps.filter(({ at }) => Date.parse(at) >= Date.parse(from)).slice(-STEPS_THAT_COUNT);
  const last = recent.at(-1);
  if (!last) return null;
  // Whoever has helpers out waits for them at the desk, unless they go on by themselves meanwhile.
  if (now?.kind === "helper" && Date.parse(last.at) <= Date.parse(now.at)) return null;
  if (!isAtIt(now) && time - Date.parse(last.at) > BACK_TO_DESK_AFTER_MS) return null;
  return mostOf(recent);
}

/** Something that takes long is still going on, however long ago it began. */
const isAtIt = (now: AgentTalk["now"]): boolean => now !== null && !["thinking", "writing", "helper"].includes(now.kind);

/** With as many of one as of the other, the latest counts. */
function mostOf(steps: Step[]): WorkKind {
  const count = (kind: WorkKind) => steps.filter(({ work }) => work === kind).length;
  return steps.map(({ work }) => work).reduce((most, work) => (count(work) >= count(most) ? work : most));
}
