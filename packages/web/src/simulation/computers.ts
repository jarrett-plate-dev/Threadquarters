import type { AgentId } from "@office/core";
import { TABLE, type Desk } from "./desk.ts";
import { ahead, distance, type Point } from "./geometry.ts";
import type { Happening } from "./happenings.ts";
import type { Person } from "./person.ts";
import { HEAVE_LETS_GO } from "./pose.ts";
import type { Walls } from "./walls.ts";
import type { You } from "./you.ts";

/** From the middle of a desk, so also across its chairs. */
const REACH = 2.1;
/** In your arms, and over your head just before it goes. */
const HELD = { ahead: 0.5, height: 0.9, raised: 1.7 };
const SPEED = 10;
const UPWARDS = 2.4;
const GRAVITY = 9.8;
const SPIN = 9;
/** Lower than this and it hits the wall below the window. */
const WINDOW_SILL = 0.7;
const OUT_OF_SIGHT = 3.5;
/** Whoever sits right in front of you is spared. */
const FLIES_FREE = 1;
const BODY = 0.55;
const HEADS = { seated: 1.3, standing: 1.8 };
/** Somewhere down in the street. */
const LANDS_ON_A_CAR_AFTER = 0.9;
const NEW_ONE_AFTER = 3.6;
const DELIVERY = { from: 3.6, seconds: 0.45 };

/** One that isn't on its desk at the moment. */
interface Loose {
  readonly desk: number;
  phase: "held" | "in the air" | "gone" | "arriving";
  /** Seconds in this phase. */
  time: number;
  /** Where the throw began. */
  from: Point;
  facing: number;
  hasLeft: boolean;
}

export interface LooseComputer {
  desk: number;
  position: Point;
  /** Of its foot. */
  height: number;
  facing: number;
  /** Head over heels, in radians. */
  tumble: number;
}

interface Around {
  you: You;
  desks: () => readonly Desk[];
  people: ReadonlyMap<AgentId, Person>;
  walls: Walls;
  happen: (happening: Happening) => void;
}

/** The computers of the leads, for as long as you leave them on their desks. A joke: the agents have what they need elsewhere. */
export class Computers {
  readonly #around: Around;
  readonly #loose = new Map<number, Loose>();

  constructor(around: Around) {
    this.#around = around;
  }

  /** Those to draw somewhere else than on their desk. */
  get loose(): LooseComputer[] {
    return [...this.#loose.values()].filter(({ phase }) => phase !== "gone").map((one) => this.#placeOf(one));
  }

  /** Also when it is broken: then the desk is empty. */
  isAway(desk: number): boolean {
    return this.#loose.has(desk);
  }

  /** Whose you could grab from where you stand. */
  withinReach(): number | null {
    const { position } = this.#around.you;
    const near = this.#around.desks()
      .map(({ at }, desk) => ({ desk, away: distance(at, position) }))
      .filter(({ desk, away }) => away < REACH && !this.isAway(desk))
      .sort((a, b) => a.away - b.away);
    return near[0]?.desk ?? null;
  }

  /** Tells whose it was. */
  grab(): number | null {
    const desk = this.withinReach();
    if (desk === null) return null;
    const { you } = this.#around;
    this.#loose.set(desk, { desk, phase: "held", time: 0, from: you.position, facing: you.facing, hasLeft: false });
    you.isLoaded = true;
    this.#around.happen({ what: "lifted", at: you.position, height: 0 });
    return desk;
  }

  /** You thought better of it. */
  putBack(): void {
    const held = this.#held;
    if (!held || this.#around.you.isBusy) return;
    this.#around.you.isLoaded = false;
    this.#goInto(held, "arriving");
  }

  throw(): void {
    const { you } = this.#around;
    const held = this.#held;
    if (!held || you.isBusy) return;
    const letGo = () => {
      you.isLoaded = false;
      held.from = ahead(you.position, you.facing, HELD.ahead);
      held.facing = you.facing;
      this.#goInto(held, "in the air");
      this.#around.happen({ what: "swing", at: you.position, height: HELD.raised });
    };
    you.perform("heave", you.facing, [{ at: HEAVE_LETS_GO, then: letGo }]);
  }

  update(seconds: number): void {
    for (const one of [...this.#loose.values()]) {
      const before = one.time;
      one.time += seconds;
      if (one.phase === "in the air") this.#fly(one);
      else if (one.phase === "gone") {
        if (one.hasLeft && before < LANDS_ON_A_CAR_AFTER && one.time >= LANDS_ON_A_CAR_AFTER) this.#around.happen({ what: "car-alarm", at: one.from, height: 0 });
        if (one.time >= NEW_ONE_AFTER) this.#goInto(one, "arriving");
      } else if (one.phase === "arriving" && one.time >= DELIVERY.seconds) {
        this.#loose.delete(one.desk);
        this.#around.happen({ what: "delivery", at: this.#deskOf(one).at, height: TABLE.height });
      }
    }
  }

  get #held(): Loose | undefined {
    return [...this.#loose.values()].find(({ phase }) => phase === "held");
  }

  #deskOf({ desk }: Loose): Desk {
    return this.#around.desks()[desk]!;
  }

  #goInto(one: Loose, phase: Loose["phase"]): void {
    one.phase = phase;
    one.time = 0;
  }

  #placeOf(one: Loose): LooseComputer {
    const { desk, phase, time, from, facing } = one;
    if (phase === "arriving") {
      const { at } = this.#deskOf(one);
      const left = 1 - Math.min(1, time / DELIVERY.seconds) ** 2;
      return { desk, position: at, height: TABLE.height + DELIVERY.from * left, facing: at.facing, tumble: 0 };
    }
    if (phase === "in the air") {
      return { desk, position: ahead(from, facing, SPEED * time), height: heightAfter(time), facing: facing + Math.PI, tumble: time * SPIN };
    }
    const { position, facing: yours, swing } = this.#around.you;
    const raised = Math.min(1, swing / HEAVE_LETS_GO);
    // Its screen towards you.
    return { desk, position: ahead(position, yours, HELD.ahead - 0.2 * Math.sin(Math.PI * raised)), height: HELD.height + (HELD.raised - HELD.height) * raised, facing: yours, tumble: 0 };
  }

  #fly(one: Loose): void {
    const { walls } = this.#around;
    const { position, height } = this.#placeOf(one);
    const flown = SPEED * one.time;
    const impact = walls.straightAhead(one.from, one.facing);
    const toWall = distance(one.from, impact.point);
    if (one.hasLeft) {
      if (flown > toWall + OUT_OF_SIGHT) this.#goInto(one, "gone");
      return;
    }
    const victim = flown > FLIES_FREE ? this.#hitBy(position, height) : null;
    if (victim) {
      victim.meltDown();
      return this.#smash(one, position, height);
    }
    if (height <= 0.05) return this.#smash(one, position, 0.1);
    if (flown < toWall) return;
    const way = walls.wayOut(impact, "kick");
    const isThrough = way.through === "opening" || (way.through === "hole" && height > WINDOW_SILL && (way.hole.shape === "window" || !way.isNew));
    if (!isThrough) return this.#smash(one, impact.point, height);
    one.hasLeft = true;
    if (way.through === "opening" || !way.isNew) return;
    walls.break(way.hole);
    this.#around.happen({ what: "glass-breaks", at: impact.point, height, hole: way.hole });
  }

  #hitBy(at: Point, height: number): Person | null {
    const isHit = ({ mishap, position, isSeated }: Person) => !mishap && distance(position, at) < BODY && height < (isSeated ? HEADS.seated : HEADS.standing);
    return [...this.#around.people.values()].find(isHit) ?? null;
  }

  #smash(one: Loose, at: Point, height: number): void {
    this.#goInto(one, "gone");
    this.#around.happen({ what: "smash", at, height });
  }
}

const heightAfter = (time: number): number => HELD.raised + UPWARDS * time - (GRAVITY * time * time) / 2;
