/** What each pet does all day. */
import { ahead, distance, facingFrom, placedAt, type Point, type Spot } from "./geometry.ts";
import type { Layout } from "./furniture.ts";
import { TABLE } from "./desk.ts";
import type { Pet } from "./pets.ts";

/** Somewhere to go, and what to do there for a while. */
export interface Whim {
  to: Spot;
  /** Up on something. */
  height?: number;
  /** In metres per second. */
  pace: number;
  mood: Pet["mood"];
  seconds: number;
}

/** What a pet can see. */
export interface Sight {
  layout: Layout;
  you: { position: Point; facing: number };
  /** How many people sit at each desk. */
  busy: readonly number[];
  random: () => number;
  /** Any free piece of floor. */
  somewhere: () => Point;
  isClear: (floor: Point) => boolean;
}

const SOMETIMES = 0.45;
/** On a desk, out of the way of the keyboard. */
const ON_DESK: Point = { x: 1.05, z: 0.28 };
/** The dog sits down on the side it comes from. When something stands there, further around you. */
const AROUND_YOU = [0, 0.8, -0.8, 1.6, -1.6, 2.4, -2.4, Math.PI];
/** The dog lets you go this far before it comes along. */
export const LONGEST_LEASH = 2.4;

const between = (random: () => number, least: number, most: number): number => least + random() * (most - least);
const facingAnywhere = (point: Point, random: () => number): Spot => ({ ...point, facing: random() * 2 * Math.PI });

export const HABITS: Record<Exclude<Pet["id"], "robot-vacuum">, (sight: Sight, from: Point) => Whim> = {
  /** Sleeps on whichever desk is busiest. */
  cat: ({ layout, busy, random, somewhere }) => {
    const busiest = busy.indexOf(Math.max(...busy));
    const desk = layout.desks[busiest];
    if (!desk || random() < SOMETIMES) return { to: facingAnywhere(somewhere(), random), pace: 1.1, mood: "sits", seconds: between(random, 6, 14) };
    const to = { ...placedAt(desk.at, ON_DESK), facing: desk.at.facing + 0.5 };
    return { to, height: TABLE.height, pace: 1.3, mood: "sleeps", seconds: between(random, 30, 90) };
  },
  /** Wherever you are is fine. */
  dog: ({ you, random, isClear }, from) => {
    const mySide = facingFrom(you.position, from) + between(random, -0.5, 0.5);
    const beside = AROUND_YOU.map((turn) => ahead(you.position, mySide + turn, 1.05)).find(isClear) ?? from;
    const away = distance(from, you.position);
    return { to: { ...beside, facing: facingFrom(beside, you.position) }, pace: away > 4 ? 3.6 : 2.4, mood: "sits", seconds: 25 };
  },
  /** Swims when there is a pond. */
  duck: ({ layout, random, somewhere }) => {
    const pond = layout.spots.get("pond");
    if (!pond || random() > SOMETIMES) return { to: facingAnywhere(somewhere(), random), pace: 0.65, mood: "stands", seconds: between(random, 2, 7) };
    const to = placedAt(pond, { x: between(random, -0.9, 0.9), z: between(random, -0.5, 0.5) });
    return { to: facingAnywhere(to, random), height: -0.03, pace: 0.65, mood: "sits", seconds: between(random, 12, 30) };
  },
  /** Nobody told it that it is extinct. */
  dinosaur: ({ random, somewhere }) => ({
    to: facingAnywhere(somewhere(), random), pace: 0.95, mood: random() < SOMETIMES ? "happy" : "stands", seconds: between(random, 3, 7),
  }),
};
