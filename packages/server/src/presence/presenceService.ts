import type { Away } from "@office/core";
import { Topic } from "../shared/topic.ts";
import type { PresenceStore } from "./presenceStore.ts";

/** Fetching coffee is not being away. */
const AWAY_AFTER_MS = 30 * 60_000;

/**
 * Notices when you come back after a while. It is kept here and not in the page, so it doesn't
 * matter which device you leave from and come back to.
 */
export class PresenceService {
  readonly changed = new Topic<Away | null>();
  readonly #store: PresenceStore;

  constructor(store: PresenceStore) {
    this.#store = store;
  }

  away(): Away | null {
    return this.#store.presence()?.away ?? null;
  }

  /** You did something in the office, on any device. */
  seeYou(): void {
    const now = new Date();
    const before = this.#store.presence();
    const lastSeen = now.toISOString();
    const isBack = before !== null && now.getTime() - Date.parse(before.lastSeen) > AWAY_AFTER_MS;
    if (!isBack) return this.#store.save({ lastSeen, away: before?.away ?? null });
    // Gone again without a look at the last summary: then this one is about both times.
    const away = { from: before.away?.from ?? before.lastSeen, until: lastSeen };
    this.#store.save({ lastSeen, away });
    this.changed.publish(away);
  }

  /** You have seen what happened. */
  putAway(): void {
    const presence = this.#store.presence();
    if (!presence?.away) return;
    this.#store.save({ ...presence, away: null });
    this.changed.publish(null);
  }
}
