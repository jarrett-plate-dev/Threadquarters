import type { AgentId } from "./agent.ts";

/** Parts of the office that come in several looks. There is one of each in use at a time. */
export const LOOK_PARTS = ["floor", "walls", "carpets", "desks"] as const;
export type LookPart = (typeof LOOK_PARTS)[number];

/** A room adds floor, a thing is a piece of furniture, a pet walks around. Looks replace what was there. */
export type GoodKind = "room" | "thing" | "pet" | LookPart;

interface GoodShape {
  id: string;
  kind: GoodKind;
  name: string;
  about: string;
  price: number;
  /** What has to be there first. */
  needs?: string;
}

/** Everything you can get for the office with the coins your agents earn. The ids are saved, so they stay as they are. */
export const GOODS = [
  { id: "break-room", kind: "room", name: "Break room", about: "Eight more metres of floor, for everything that isn't work.", price: 600 },
  { id: "garden", kind: "room", name: "Garden", about: "Grass, a tree and a pond, behind the break room.", price: 1200, needs: "break-room" },

  { id: "bunk-bed", kind: "thing", name: "Bunk bed", about: "Room for two more to sleep on the job.", price: 220 },
  { id: "gym-mat", kind: "thing", name: "Gym mat", about: "Somebody has to do push-ups between two deploys.", price: 90 },
  { id: "snack-machine", kind: "thing", name: "Snack machine", about: "It takes their coins, not yours.", price: 160 },
  { id: "aquarium", kind: "thing", name: "Aquarium", about: "They stare at the fish. The fish stare back.", price: 180 },
  { id: "treadmill", kind: "thing", name: "Treadmill", about: "Running, without getting anywhere.", price: 260 },
  { id: "arcade", kind: "thing", name: "Arcade cabinet", about: "The high score is AAA.", price: 280 },
  { id: "dance-floor", kind: "thing", name: "Dance floor", about: "It lights up. So do they.", price: 450 },
  { id: "golden-toilet", kind: "thing", name: "Golden toilet", about: "In the open, for transparency.", price: 500 },
  { id: "statue", kind: "thing", name: "Statue of you", about: "Solid gold. They salute it, as they should.", price: 800 },
  { id: "campfire", kind: "thing", name: "Campfire", about: "Indoors? It's in the garden. Relax.", price: 150, needs: "garden" },
  { id: "sunbeds", kind: "thing", name: "Sunbeds", about: "Two of them, always taken.", price: 240, needs: "garden" },
  { id: "trampoline", kind: "thing", name: "Trampoline", about: "For agents who want to go up in the world.", price: 380, needs: "garden" },
  { id: "hot-tub", kind: "thing", name: "Hot tub", about: "Seats three. They keep their clothes on.", price: 700, needs: "garden" },

  { id: "duck", kind: "pet", name: "Duck", about: "Explain your bug to it.", price: 120 },
  { id: "robot-vacuum", kind: "pet", name: "Robot vacuum", about: "Bumps into everything and is proud of it.", price: 200 },
  { id: "cat", kind: "pet", name: "Cat", about: "Sits on whichever desk is busiest.", price: 250 },
  { id: "dog", kind: "pet", name: "Dog", about: "Follows you around. Thinks you did a great job.", price: 300 },
  { id: "dinosaur", kind: "pet", name: "Small dinosaur", about: "Legacy code.", price: 1500 },

  { id: "dark-oak", kind: "floor", name: "Dark oak", about: "Looks as if something important happens here.", price: 120 },
  { id: "checkered", kind: "floor", name: "Checkered tiles", about: "Black and white, like a diner.", price: 150 },
  { id: "marble", kind: "floor", name: "Marble", about: "Cold feet, warm feeling.", price: 300 },
  { id: "lava", kind: "floor", name: "Lava", about: "The floor is lava. Nobody seems to mind.", price: 600 },

  { id: "navy", kind: "walls", name: "Navy blue", about: "Calm, with a white rail.", price: 100 },
  { id: "brick", kind: "walls", name: "Brick", about: "Every start-up needs some.", price: 180 },
  { id: "jungle", kind: "walls", name: "Jungle wallpaper", about: "Leaves as large as a laptop.", price: 220 },
  { id: "space", kind: "walls", name: "Outer space", about: "Stars, and one planet.", price: 350 },

  { id: "persian", kind: "carpets", name: "Persian carpets", about: "In the colours of each team.", price: 140 },
  { id: "zebra", kind: "carpets", name: "Zebra stripes", about: "Loud.", price: 160 },
  { id: "race-track", kind: "carpets", name: "Race track", about: "The one from your childhood bedroom.", price: 200 },
  { id: "rainbow", kind: "carpets", name: "Rainbow", about: "All of the colours, for all of the teams.", price: 240 },

  { id: "wide-desks", kind: "desks", name: "Bigger desks", about: "Room for a second screen and three empty mugs.", price: 350 },
  { id: "boss-desks", kind: "desks", name: "Boss desks", about: "Dark wood, golden legs, a lamp and far too much space.", price: 900, needs: "wide-desks" },
] as const satisfies readonly GoodShape[];

export type GoodId = (typeof GOODS)[number]["id"];
export interface Good extends GoodShape {
  id: GoodId;
  needs?: GoodId;
}

export const GOOD_IDS = GOODS.map(({ id }) => id) as [GoodId, ...GoodId[]];
export const goodOf = (id: GoodId): Good => GOODS.find((good) => good.id === id)!;
export const isLook = (kind: GoodKind): kind is LookPart => (LOOK_PARTS as readonly string[]).includes(kind);

/** Null for the way the office was built. */
export type Look = Readonly<Record<LookPart, GoodId | null>>;
export const PLAIN_LOOK: Look = { floor: null, walls: null, carpets: null, desks: null };

export interface ShopState {
  coins: number;
  /** Everything that ever came in, spent or not. The rocket in the workshop grows with it. */
  earned: number;
  /** In the order you bought it. */
  owned: readonly GoodId[];
  look: Look;
}

export const EMPTY_SHOP: ShopState = { coins: 0, earned: 0, owned: [], look: PLAIN_LOOK };

/** Coins that just came in. */
export interface Pay {
  coins: number;
  /** Who earned them. Null when it was you. */
  agentId: AgentId | null;
}

/** That many coins together build one rocket. */
export const ROCKET_PRICE = 1000;
export const rocketsLaunched = ({ earned }: Pick<ShopState, "earned">): number => Math.floor(earned / ROCKET_PRICE);
/** How far the next one is, from 0 to 1. */
export const rocketProgress = ({ earned }: Pick<ShopState, "earned">): number => (earned % ROCKET_PRICE) / ROCKET_PRICE;
