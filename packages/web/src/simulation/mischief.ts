import type { AgentId } from "@office/core";
import { ahead, clamp, distance, facingFrom, turnTowards, type Point } from "./geometry.ts";
import type { Happening } from "./happenings.ts";
import type { Person } from "./person.ts";
import { HAMMER_LANDS, KICK_LANDS } from "./pose.ts";
import { Walls, isOpen, placeOf } from "./walls.ts";
import type { You } from "./you.ts";

/** How far you can jump, feet first. Close by you get anybody, further off only who is in front of you. */
const KICK_REACH = 2.1;
const CLOSE_BY = 1.3;
const IN_FRONT = 1.1;
/** You land beside them, not on top of them. */
const BODIES_APART = 0.7;
const FASTEST_DASH = 4.5;
const DASH_AT_NOTHING = 2;
const FOOT_REACHES = 1.2;
const REPAIR_REACH = 1.9;
const HIP_HEIGHT = 1;

/** Kicking people out, kicking walls in, and mending them. The agents themselves never notice. */
export class Mischief {
  readonly walls = new Walls();
  readonly #you: You;
  readonly #people: ReadonlyMap<AgentId, Person>;
  readonly #happen: (happening: Happening) => void;

  constructor(you: You, people: ReadonlyMap<AgentId, Person>, happen: (happening: Happening) => void) {
    this.#you = you;
    this.#people = people;
    this.#happen = happen;
  }

  hasTarget(): boolean {
    return this.#target() !== null;
  }

  /** At whoever is nearest, else at the wall in front of you, else at the air. */
  kick(): void {
    const target = this.#target();
    if (target) return this.#kickOut(target);
    const { position, facing } = this.#you;
    const at = this.walls.straightAhead(position, facing);
    const isWall = !isOpen(at) && distance(position, at.point) < FOOT_REACHES;
    this.#happen({ what: "swing", at: position, height: HIP_HEIGHT });
    if (isWall) this.#you.perform("kick", facingFrom(position, at.point), [{ at: KICK_LANDS.kick, then: () => this.#kickWall() }]);
    else this.#you.perform("dropkick", facing, [{ at: KICK_LANDS.dropkick, then: () => {} }], DASH_AT_NOTHING);
  }

  /** What you could repair from where you stand. */
  brokenWithin(): "wall" | "window" | null {
    const breach = this.walls.nearest(this.#you.position, REPAIR_REACH);
    return breach && (breach.hole.shape === "window" ? "window" : "wall");
  }

  repair(): void {
    const breach = this.walls.nearest(this.#you.position, REPAIR_REACH);
    if (!breach) return;
    const at = placeOf(breach.hole);
    const strikes = HAMMER_LANDS.map((moment, index) => ({
      at: moment,
      then: () => {
        breach.open = 1 - (index + 1) / HAMMER_LANDS.length;
        this.#happen({ what: "hammer", at, height: HIP_HEIGHT });
        if (index < HAMMER_LANDS.length - 1) return;
        this.walls.close(breach);
        this.#happen({ what: "repaired", at, height: HIP_HEIGHT, hole: breach.hole });
      },
    }));
    this.#you.perform("hammer", facingFrom(this.#you.position, at), strikes);
  }

  /** Follows everybody in the air. Tells who is back. */
  update(seconds: number): Person[] {
    return [...this.#people.values()].filter((person) => person.flight !== null && this.#fly(person, seconds));
  }

  #target(): Person | null {
    const { position, facing } = this.#you;
    const isWithinReach = (person: Person) => {
      const away = distance(position, person.position);
      const aside = Math.abs(turnTowards(facing, facingFrom(position, person.position), Infinity) - facing);
      return away < CLOSE_BY || (away < KICK_REACH && aside < IN_FRONT);
    };
    const near = [...this.#people.values()].filter((person) => person.mishap === null && isWithinReach(person));
    return near.sort((a, b) => distance(position, a.position) - distance(position, b.position))[0] ?? null;
  }

  #kickOut(target: Person): void {
    const { position } = this.#you;
    const facing = facingFrom(position, target.position);
    const dash = clamp((distance(position, target.position) - BODIES_APART) / KICK_LANDS.dropkick, 0, FASTEST_DASH);
    this.#happen({ what: "swing", at: position, height: HIP_HEIGHT });
    const land = () => {
      if (target.mishap) return;
      this.#happen({ what: "hit", at: target.position, height: HIP_HEIGHT });
      target.launch(this.walls.wayOut(this.walls.straightAhead(target.position, facing), "person"));
    };
    this.#you.perform("dropkick", facing, [{ at: KICK_LANDS.dropkick, then: land }], dash);
  }

  #kickWall(): void {
    const { position, facing } = this.#you;
    const way = this.walls.wayOut(this.walls.straightAhead(position, facing), "kick");
    if (way.through === "hole" && way.isNew) this.#break(way.hole);
    else this.#happen({ what: "thud", at: ahead(position, facing, FOOT_REACHES / 2), height: HIP_HEIGHT });
  }

  #break(hole: Parameters<Walls["break"]>[0]): void {
    this.walls.break(hole);
    this.#happen({ what: hole.shape === "window" ? "glass-breaks" : "wall-breaks", at: placeOf(hole), height: HIP_HEIGHT, hole });
  }

  /** True once they are back. */
  #fly(person: Person, seconds: number): boolean {
    const flight = person.flight!;
    const phase = flight.update(seconds);
    if (phase === null) return false;
    const { way, position: at, height } = flight;
    if (phase === "away" && way.through === "hole" && way.isNew) this.#break(way.hole);
    if (phase === "against the wall") this.#happen({ what: "splat", at, height });
    if (phase === "gone") this.#happen({ what: "star", at, height });
    return phase === "over";
  }

  /** Where to look: the last one still in sight. */
  get spectacle(): Point | null {
    const flying = [...this.#people.values()].map(({ flight }) => flight).filter((flight) => flight !== null && flight.phase !== "gone");
    return flying.at(-1)?.position ?? null;
  }
}
