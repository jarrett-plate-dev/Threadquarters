/** Who hits whom, and when. The winner is drawn by lot before the bell, the rest only has to look good. */
import { ATTACKS, FINISHERS, MOVES, type Attack, type Finisher } from "./fightMoves.ts";

export type Corner = 0 | 1;
export const otherCorner = (corner: Corner): Corner => (corner === 0 ? 1 : 0);

export interface Blow {
  /** In seconds from the bell. */
  at: number;
  by: Corner;
  move: Attack | Finisher;
  /** Of the other one's hundred. 0 is a miss. */
  damage: number;
}

export const isFinisher = (move: Blow["move"]): move is Finisher => move in FINISHERS;
/** When it arrives, in seconds from the bell. */
export const landsAt = ({ at, move }: Blow): number => at + MOVES[move].lands[0]!;

const FIRST = 0.9;
/** Long enough to get back on your feet. */
const PAUSE = { shortest: 1.25, more: 0.5 };
const WINNERS = [18, 22, 26];
const LOSERS = [20, 24, 28];
const THE_LAST = 100 - WINNERS.reduce((sum, damage) => sum + damage, 0);

/** `random` gives numbers from 0 up to 1. */
export function planBlows(winner: Corner, random: () => number): Blow[] {
  const loser = otherCorner(winner);
  const exchange = shuffled(
    [...WINNERS.map((damage) => ({ by: winner, damage })), ...LOSERS.map((damage) => ({ by: loser, damage })), { by: winner, damage: 0 }, { by: loser, damage: 0 }],
    random,
  );
  const [attacks, more] = [shuffled(Object.keys(ATTACKS) as Attack[], random), shuffled(Object.keys(ATTACKS) as Attack[], random)];
  let at = FIRST;
  const blows = exchange.map((turn, index): Blow => {
    const blow = { ...turn, at, move: [...attacks, ...more][index]! };
    at += PAUSE.shortest + random() * PAUSE.more;
    return blow;
  });
  return [...blows, { at: at + 0.4, by: winner, damage: THE_LAST, move: shuffled(Object.keys(FINISHERS) as Finisher[], random)[0]! }];
}

function shuffled<T>(all: T[], random: () => number): T[] {
  const left = [...all];
  return all.map(() => left.splice(Math.floor(random() * left.length), 1)[0]!);
}
