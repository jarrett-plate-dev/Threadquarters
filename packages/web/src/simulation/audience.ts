import { Gathering } from "./gathering.ts";
import type { Person } from "./person.ts";
import type { Ring } from "./ring.ts";

const spotsAt = ({ steps, places }: Ring) => [...steps, ...places];

/** The two who will box, and everybody who comes to watch. */
export class Audience extends Gathering {
  constructor(ring: Ring) {
    super(spotsAt(ring).map((spot) => ({ spot, seated: false, desk: null, poses: ["stand" as const] })));
  }

  arrange(ring: Ring): void {
    this.move(spotsAt(ring));
  }

  /** Whoever finds no place any more stays at their desk. */
  call(fighters: readonly [Person, Person], others: Person[]): void {
    this.end();
    const [red, blue, ...rest] = this.places;
    this.give(fighters[0], red!);
    this.give(fighters[1], blue!);
    this.seat(others.slice(0, rest.length), rest);
  }

  cheer(isCheering: boolean): void {
    for (const place of this.places) place.poses = [isCheering ? "cheer" : "stand"];
  }
}
