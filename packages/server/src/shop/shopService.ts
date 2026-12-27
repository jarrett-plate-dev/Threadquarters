import { goodOf, isLook, type GoodId, type LookPart, type Pay, type ShopState } from "@office/core";
import { Topic } from "../shared/topic.ts";
import type { ShopStore } from "./shopStore.ts";

/** The purse and what you bought from it. Nothing here costs real money or reaches an agent: it's a game. */
export class ShopService {
  readonly changed = new Topic<ShopState>();
  /** Coins that just came in, for a little show above whoever earned them. */
  readonly paid = new Topic<Pay>();
  readonly #store: ShopStore;

  constructor(store: ShopStore) {
    this.#store = store;
  }

  state(): ShopState {
    return this.#store.state();
  }

  pay(pay: Pay): void {
    this.#store.earn(pay.coins);
    this.paid.publish(pay);
    this.#tell();
  }

  buy(id: GoodId): void {
    const { kind, name, price, needs } = goodOf(id);
    const { coins, owned } = this.state();
    if (owned.includes(id)) throw new Error(`You have the ${name.toLowerCase()} already.`);
    if (needs && !owned.includes(needs)) throw new Error(`First you need the ${goodOf(needs).name.toLowerCase()}.`);
    if (coins < price) throw new Error(`That is ${price - coins} coins short.`);
    this.#store.buy(id, price);
    if (isLook(kind)) this.#store.use(kind, id);
    this.#tell();
  }

  /** Null puts it back to the way the office was built. */
  use(part: LookPart, good: GoodId | null): void {
    if (good !== null && (goodOf(good).kind !== part || !this.state().owned.includes(good))) throw new Error("You don't have that.");
    this.#store.use(part, good);
    this.#tell();
  }

  #tell(): void {
    this.changed.publish(this.state());
  }
}
