import { GOOD_IDS, ROCKET_PRICE, goodOf, isLook, rocketProgress, type Good, type GoodKind, type LookPart } from "@office/core";
import { useAction, useOffice } from "../office.ts";
import { Panel, Problem } from "../shared/panel.tsx";
import { Coins } from "./coins.tsx";
import { PICTURES } from "./pictures.ts";

const SHELVES: [kind: GoodKind, title: string][] = [
  ["room", "More office"], ["thing", "Furniture"], ["pet", "Pets"], ["desks", "Desks"], ["floor", "Floors"], ["walls", "Walls"], ["carpets", "Carpets"],
];
const GOODS = GOOD_IDS.map(goodOf);

/** What you can get for the office with the coins your agents earn. */
export function ShopScreen() {
  const { shop } = useOffice().store;
  return (
    <Panel title="Shop" about={<p>Your agents earn coins when they get something done, and so do you with focus time. It's all for fun.</p>}>
      <div class="panel-body shop">
        <section class="shop-purse">
          <p>
            <Coins count={shop.value.coins} /> to spend
          </p>
          <Rocket />
        </section>
        {SHELVES.map(([kind, title]) => (
          <section key={kind}>
            <h2>{title}</h2>
            <ul>
              {isLook(kind) && <AsBuilt part={kind} />}
              {GOODS.filter((good) => good.kind === kind).map((good) => (
                <Item key={good.id} good={good} />
              ))}
            </ul>
          </section>
        ))}
      </div>
    </Panel>
  );
}

function Rocket() {
  const { shop } = useOffice().store;
  const progress = rocketProgress(shop.value);
  return (
    <label class="shop-rocket">
      The rocket in the workshop
      <progress max={1} value={progress} />
      <span>Every coin you ever earned builds it, also the ones you spend. {ROCKET_PRICE - (shop.value.earned % ROCKET_PRICE)} more and it leaves.</span>
    </label>
  );
}

function Item({ good }: { good: Good }) {
  const { store } = useOffice();
  const { run, isBusy, problem } = useAction();
  const { coins, owned, look } = store.shop.value;
  const isYours = owned.includes(good.id);
  const isMissing = good.needs !== undefined && !owned.includes(good.needs);
  const short = good.price - coins;
  return (
    <li class={isYours ? "shop-item is-yours" : "shop-item"}>
      <span class="shop-picture" aria-hidden="true">
        {PICTURES[good.id]}
      </span>
      <div>
        <strong>{good.name}</strong>
        <p>{good.about}</p>
        {isMissing && <p class="shop-needs">Needs the {goodOf(good.needs!).name.toLowerCase()} first</p>}
        <Problem text={problem} />
      </div>
      {isYours && isLook(good.kind) ? (
        <UseLook name={good.name} part={good.kind} isInUse={look[good.kind] === good.id} isBusy={isBusy} use={() => run({ do: "use-look", part: good.kind as LookPart, good: good.id })} />
      ) : isYours ? (
        <span class="shop-yours">Yours</span>
      ) : (
        <button type="button" disabled={isBusy || isMissing || short > 0} title={short > 0 ? `${short} more to go` : undefined} aria-label={`Buy ${good.name} for ${good.price} coins`} onClick={() => run({ do: "buy", good: good.id })}>
          <Coins count={good.price} />
        </button>
      )}
    </li>
  );
}

/** The way back, once you have something else. */
function AsBuilt({ part }: { part: LookPart }) {
  const { store } = useOffice();
  const { run, isBusy, problem } = useAction();
  const { look, owned } = store.shop.value;
  if (!owned.some((id) => goodOf(id).kind === part)) return null;
  return (
    <li class="shop-item is-yours">
      <span class="shop-picture" aria-hidden="true">
        🏢
      </span>
      <div>
        <strong>As built</strong>
        <p>The way it was on the first day.</p>
        <Problem text={problem} />
      </div>
      <UseLook name="As built" part={part} isInUse={look[part] === null} isBusy={isBusy} use={() => run({ do: "use-look", part, good: null })} />
    </li>
  );
}

function UseLook({ name, part, isInUse, isBusy, use }: { name: string; part: LookPart; isInUse: boolean; isBusy: boolean; use: () => void }) {
  const words = isInUse ? "In use" : part === "walls" ? "Put up" : part === "desks" ? "Move in" : "Lay it";
  return (
    <button type="button" aria-label={`${name}: ${words}`} aria-pressed={isInUse} disabled={isBusy || isInUse} onClick={use}>
      {words}
    </button>
  );
}
