import type { AgentId } from "@office/core";
import { isFinisher, landsAt, otherCorner, planBlows, type Blow, type Corner } from "./blows.ts";
import { Fighter } from "./fighter.ts";
import { ATTACKS, FINISHERS, MOVES, OUT_OF_THE_WAY } from "./fightMoves.ts";
import { SOUTH } from "./floorPlan.ts";
import { APART, footworkFor, placeOfTheLast, sideOf, type Footwork } from "./footwork.ts";
import { clamp, distance, placedAt, turnTowards, type Point, type Spot } from "./geometry.ts";
import type { Happening } from "./happenings.ts";
import type { Person } from "./person.ts";
import { RING, RING_LANDS, type Ring } from "./ring.ts";

/** The longest each part takes. The first one is over as soon as both are there, the fight itself with the last blow. */
const SECONDS = { gathering: 14, climbing: 0.5, "facing off": 2.4, fighting: Infinity, down: 3.8, decided: 6 };
type Phase = keyof typeof SECONDS;
const AFTER: Partial<Record<Phase, Phase>> = { gathering: "climbing", climbing: "facing off", "facing off": "fighting", fighting: "down", down: "decided" };

const CORNER = 1.5;
const HOP = 0.45;
/** Radians a second, for somebody who turns to the public. */
const TURNS = 6;
/** Not before they lie. */
const COUNTS = [1.7, 2.4, 3.1];
const CHEERS_EVERY = 2.4;
const NOT_THERE_YET = 0.3;

export interface FightState {
  phase: Phase;
  /** Red and blue. */
  corners: readonly [AgentId, AgentId];
  /** Out of a hundred. */
  health: readonly [number, number];
  /** Null until it is decided. */
  winner: Corner | null;
}

interface Around {
  people: ReadonlyMap<AgentId, Person>;
  ring: () => Ring;
  happen: (happening: Happening) => void;
  random: () => number;
}

/** One fight between two agents, from the ring coming down to somebody being right. A joke: the lot decides, and neither agent hears of it. */
export class FightNight {
  readonly #corners: readonly [AgentId, AgentId];
  readonly #around: Around;
  readonly #winner: Corner;
  readonly #blows: Blow[];
  readonly #footwork: readonly [Footwork, Footwork];
  readonly #end: Point;
  readonly #health: [number, number] = [100, 100];
  #fighters: [Fighter, Fighter] | null = null;
  #phase: Phase = "gathering";
  #time = 0;
  /** What still happens in this phase, in order. */
  #moments: { at: number; then: () => void }[];
  #isOver = false;

  constructor(corners: readonly [AgentId, AgentId], around: Around) {
    this.#corners = corners;
    this.#around = around;
    this.#winner = around.random() < 0.5 ? 0 : 1;
    this.#blows = planBlows(this.#winner, around.random);
    this.#footwork = footworkFor(this.#blows);
    this.#end = placeOfTheLast(this.#blows);
    this.#moments = [{ at: RING_LANDS, then: () => this.#tell({ what: "ring-lands" }, { x: 0, z: 0 }, 0.2) }];
  }

  get state(): FightState {
    return { phase: this.#phase, corners: this.#corners, health: [...this.#health], winner: this.#phase === "decided" ? this.#winner : null };
  }

  /** The ring stands where the table was. */
  get isRingDown(): boolean {
    return this.#phase !== "gathering" || this.#time >= RING_LANDS;
  }

  get isCheering(): boolean {
    return this.#phase === "fighting" || this.#phase === "decided";
  }

  /** False once it is over, or when somebody it is about has left. */
  update(seconds: number): boolean {
    const [red, blue] = this.#corners.map((id) => this.#around.people.get(id));
    if (this.#isOver || !red || !blue || red.leaving || blue.leaving) {
      for (const person of [red, blue]) if (person) this.#letGo(person);
      return false;
    }
    this.#time += seconds;
    if (this.#phase === "gathering" && this.#time > RING_LANDS && this.#areThere(red, blue)) this.#goOn();
    if (this.#time >= SECONDS[this.#phase]) this.#goOn();
    while (this.#moments[0] && this.#moments[0].at <= this.#time) this.#moments.shift()!.then();
    if (this.#fighters) this.#place(this.#fighters, [red, blue], seconds);
    return true;
  }

  /** Whatever happened to somebody in the meantime comes first. */
  #areThere(...fighters: Person[]): boolean {
    return fighters.every(({ mishap, position, seat }) => !mishap && distance(position, seat.spot) < NOT_THERE_YET);
  }

  #goOn(): void {
    const next = AFTER[this.#phase];
    if (!next) {
      this.#isOver = true;
      return;
    }
    this.#phase = next;
    this.#time = 0;
    this.#moments = this.#momentsOf(next);
  }

  #momentsOf(phase: Phase): { at: number; then: () => void }[] {
    const middle = { x: 0, z: 0 };
    switch (phase) {
      case "climbing":
        this.#fighters = [new Fighter(this.#around.ring().steps[0]), new Fighter(this.#around.ring().steps[1])];
        return [];
      case "fighting":
        return [
          { at: 0, then: () => this.#tell({ what: "bell" }, middle, 2) },
          ...this.#blows.flatMap((blow) => this.#momentsOfBlow(blow)),
          ...Array.from({ length: Math.ceil(this.#blows.at(-1)!.at / CHEERS_EVERY) }, (_, index) => ({ at: 0.3 + index * CHEERS_EVERY, then: () => this.#tell({ what: "cheer" }, middle, 1) })),
        ].sort((a, b) => a.at - b.at);
      case "down":
        return COUNTS.map((at, index) => ({ at, then: () => this.#tell({ what: "count", count: index + 1 }, middle, 1.7) }));
      case "decided":
        return [
          { at: 0, then: () => this.#decide() },
          { at: 2.2, then: () => this.#tell({ what: "cheer" }, middle, 1) },
        ];
      default:
        return [];
    }
  }

  #momentsOfBlow(blow: Blow): { at: number; then: () => void }[] {
    const { at, by, move, damage } = blow;
    const { lands, height } = MOVES[move];
    const [attacker, other, on] = [this.#fighters![by], this.#fighters![otherCorner(by)], otherCorner(by)];
    const happen = (what: "miss" | "punch" | "knockout") => this.#around.happen({ what, at: other.position, height: RING.height + height });
    const swing = { at, then: () => attacker.perform(move) };

    if (isFinisher(move)) {
      const { fall } = FINISHERS[move];
      const land = () => {
        this.#health[on] = 0;
        other.perform(fall);
        other.stance = fall;
        happen("knockout");
        this.#goOn();
      };
      return [swing, { at: landsAt(blow), then: land }];
    }
    const { hurts, dodge } = ATTACKS[move];
    if (damage === 0) {
      return [swing, { at: landsAt(blow) - OUT_OF_THE_WAY[dodge], then: () => other.perform(dodge) }, { at: landsAt(blow), then: () => happen("miss") }];
    }
    const land = () => {
      this.#health[on] = Math.max(0, this.#health[on] - damage / lands.length);
      if (other.pose !== hurts) other.perform(hurts);
      happen("punch");
    };
    return [swing, ...lands.map((after) => ({ at: at + after, then: land }))];
  }

  #decide(): void {
    const winner = this.#fighters![this.#winner];
    winner.stance = "victory";
    this.#around.happen({ what: "victory", at: winner.position, height: RING.height + 1.2 });
  }

  #place(fighters: [Fighter, Fighter], people: [Person, Person], seconds: number): void {
    const ring = this.#around.ring();
    fighters.forEach((fighter, corner) => {
      const place = this.#standsAt(corner as Corner);
      const facing = ring.at.facing + place.facing;
      const isRight = this.#phase === "decided" && corner === this.#winner;
      fighter.position = { ...placedAt(ring.at, place), facing: isRight ? turnTowards(facing, SOUTH, this.#time * TURNS) : facing };
      fighter.height = this.#phase === "climbing" ? RING.height * this.#part + HOP * Math.sin(Math.PI * this.#part) : RING.height;
      fighter.update(seconds);
      // Again and again, because everybody is somebody new after the connection dropped.
      people[corner]!.bout = fighter;
    });
  }

  get #part(): number {
    return clamp(this.#time / SECONDS[this.#phase], 0, 1);
  }

  /** In seconds. It goes on when somebody is down, because they still have to land. */
  get #sinceBell(): number {
    const knockout = landsAt(this.#blows.at(-1)!);
    if (this.#phase === "fighting") return this.#time;
    return knockout + this.#time + (this.#phase === "decided" ? SECONDS.down : 0);
  }

  /** In the ring, seen from its middle. */
  #standsAt(corner: Corner): Spot {
    const side = sideOf(corner);
    const forwards = (-side * Math.PI) / 2;
    const step = RING.width / 2 + 0.45;
    if (this.#phase === "climbing") return { x: side * (step + (CORNER - step) * this.#part), z: 0, facing: forwards };
    if (this.#phase === "facing off") return { x: side * (CORNER + (APART - CORNER) * clamp((this.#part - 0.55) / 0.4, 0, 1)), z: 0, facing: forwards };

    // Round and round each other, until the end.
    const now = this.#sinceBell;
    const calm = 1 - now / this.#blows.at(-1)!.at;
    const restless = clamp(calm * 3, 0, 1);
    const turn = 0.7 * Math.sin(now * 0.6) * restless;
    const { ahead, aside, turned } = this.#footwork[corner].at(now);
    const facing = forwards - turn;
    const from = {
      x: 0.45 * Math.sin(now * 0.7) * restless + this.#end.x * (1 - restless) + side * (APART - ahead) * Math.cos(turn),
      z: 0.3 * Math.sin(now * 1.1) * restless + this.#end.z * (1 - restless) + side * (APART - ahead) * Math.sin(turn),
    };
    return { x: from.x - aside * Math.cos(facing), z: from.z + aside * Math.sin(facing), facing: facing + turned };
  }

  #letGo(person: Person): void {
    if (!person.bout) return;
    person.land();
    this.#around.happen({ what: "back", at: person.position, height: 0 });
  }

  #tell(what: { what: "ring-lands" | "bell" | "cheer" } | { what: "count"; count: number }, place: Point, height: number): void {
    this.#around.happen({ ...what, at: placedAt(this.#around.ring().at, place), height });
  }
}
