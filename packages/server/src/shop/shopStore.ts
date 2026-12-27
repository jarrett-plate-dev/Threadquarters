import { GOOD_IDS, LOOK_PARTS, PLAIN_LOOK, type GoodId, type Look, type LookPart, type ShopState } from "@office/core";
import type { DatabaseSync } from "node:sqlite";

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS purse (
    -- There is only one.
    id INTEGER PRIMARY KEY CHECK (id = 1),
    coins INTEGER NOT NULL CHECK (coins >= 0),
    earned INTEGER NOT NULL
  ) STRICT;
  CREATE TABLE IF NOT EXISTS bought_good (good TEXT PRIMARY KEY, at TEXT NOT NULL) STRICT;
  CREATE TABLE IF NOT EXISTS look (part TEXT PRIMARY KEY, good TEXT NOT NULL) STRICT;
`;

const isGood = (id: string): id is GoodId => (GOOD_IDS as string[]).includes(id);

export class ShopStore {
  readonly #database: DatabaseSync;

  /** `gift` is what is in the purse on the first day. */
  constructor(database: DatabaseSync, gift: number) {
    database.exec(SCHEMA);
    database.prepare(`INSERT OR IGNORE INTO purse (id, coins, earned) VALUES (1, ?, 0)`).run(gift);
    this.#database = database;
  }

  state(): ShopState {
    const { coins, earned } = this.#database.prepare(`SELECT coins, earned FROM purse`).get() as unknown as Pick<ShopState, "coins" | "earned">;
    const owned = this.#database.prepare(`SELECT good FROM bought_good ORDER BY rowid`).all().map(({ good }) => String(good));
    return { coins, earned, owned: owned.filter(isGood), look: this.#look() };
  }

  earn(coins: number): void {
    this.#database.prepare(`UPDATE purse SET coins = coins + ?1, earned = earned + ?1`).run(coins);
  }

  /** Paid for and yours, or neither. */
  buy(good: GoodId, price: number): void {
    this.#database.exec("BEGIN");
    try {
      this.#database.prepare(`UPDATE purse SET coins = coins - ?`).run(price);
      this.#database.prepare(`INSERT INTO bought_good (good, at) VALUES (?, ?)`).run(good, new Date().toISOString());
      this.#database.exec("COMMIT");
    } catch (error) {
      this.#database.exec("ROLLBACK");
      throw error;
    }
  }

  use(part: LookPart, good: GoodId | null): void {
    if (good === null) this.#database.prepare(`DELETE FROM look WHERE part = ?`).run(part);
    else this.#database.prepare(`INSERT OR REPLACE INTO look (part, good) VALUES (?, ?)`).run(part, good);
  }

  #look(): Look {
    const rows = this.#database.prepare(`SELECT part, good FROM look`).all().map(({ part, good }) => [String(part), String(good)] as const);
    const chosen = new Map(rows);
    return { ...PLAIN_LOOK, ...Object.fromEntries(LOOK_PARTS.flatMap((part) => {
      const good = chosen.get(part);
      return good !== undefined && isGood(good) ? [[part, good]] : [];
    })) };
  }
}
