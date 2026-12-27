import type { AgentId } from "@office/core";
import { ahead, distance, facingFrom, seenFrom, turnTowards } from "./geometry.ts";
import type { Happening } from "./happenings.ts";
import type { Person } from "./person.ts";
import { SHOT_FALLS } from "./pose.ts";
import { isOpen, type Walls } from "./walls.ts";
import type { You } from "./you.ts";

const REACH = 9;
/** You don't have to aim well: this much to the side still counts, and a little more further away. */
const ASIDE = { nearby: 0.6, perMetre: 0.1 };
/** Looking the same way as they do, give or take. */
const BEHIND = 1.1;
/** Where the barrel ends while you aim, in metres from where you stand. */
const MUZZLE = { ahead: 0.93, height: 1.54 };
const CHEST = 1.1;

/** Your revolver. A joke, like the kicking: whoever you hit turns out to be a robot, and the agent never notices. */
export class Shooting {
  readonly #you: You;
  readonly #people: ReadonlyMap<AgentId, Person>;
  readonly #walls: Walls;
  readonly #happen: (happening: Happening) => void;

  constructor(you: You, people: ReadonlyMap<AgentId, Person>, walls: Walls, happen: (happening: Happening) => void) {
    this.#you = you;
    this.#people = people;
    this.#walls = walls;
    this.#happen = happen;
  }

  /** Out of its holster, or back in. */
  draw(): void {
    this.#you.isArmed = !this.#you.isArmed;
    this.#happen({ what: "draw", at: this.#you.position, height: MUZZLE.height });
  }

  hasTarget(): boolean {
    return this.#target() !== null;
  }

  fire(): void {
    const target = this.#target();
    const { position, facing } = this.#you;
    const at = target ? facingFrom(position, target.position) : facing;
    this.#you.perform("shoot", at, [{ at: SHOT_FALLS, then: () => this.#shoot(target, at) }]);
  }

  /** Follows everybody who was hit. Tells who is back. */
  update(seconds: number): Person[] {
    return [...this.#people.values()].filter((person) => {
      const phase = person.meltdown?.update(seconds) ?? null;
      if (phase === "in pieces") this.#happen({ what: "pop", at: person.position, height: CHEST });
      return phase === "over";
    });
  }

  #shoot(target: Person | null, facing: number): void {
    const { position } = this.#you;
    this.#happen({ what: "bang", at: ahead(position, facing, MUZZLE.ahead), height: MUZZLE.height, facing });
    if (!target) return this.#miss(facing);
    if (target.mishap) return;
    const isFromBehind = Math.abs(turnTowards(target.facing, facing, Infinity) - target.facing) < BEHIND;
    this.#happen({ what: "zap", at: target.position, height: CHEST, isFromBehind });
    target.meltDown();
  }

  /** Glass breaks. Anything else sends it back with a ping. */
  #miss(facing: number): void {
    const at = this.#walls.straightAhead(this.#you.position, facing);
    if (isOpen(at)) return;
    const window = this.#walls.windowAt(at);
    if (window) {
      this.#walls.break(window);
      this.#happen({ what: "glass-breaks", at: at.point, height: MUZZLE.height, hole: window });
    } else this.#happen({ what: "ping", at: at.point, height: MUZZLE.height });
  }

  /** Whoever is nearest of those in front of you. */
  #target(): Person | null {
    const { position, facing } = this.#you;
    const inFront = [...this.#people.values()].filter((person) => {
      const { x: aside, z: away } = seenFrom({ ...position, facing }, person.position);
      return person.mishap === null && away > 0 && away < REACH && Math.abs(aside) < ASIDE.nearby + away * ASIDE.perMetre;
    });
    return inFront.sort((a, b) => distance(position, a.position) - distance(position, b.position))[0] ?? null;
  }
}
