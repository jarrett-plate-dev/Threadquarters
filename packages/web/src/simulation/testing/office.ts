/** A room to try things out in, for the tests. */
import type { Agent } from "@office/core";
import type { Happening } from "../happenings.ts";
import { OfficeSimulation } from "../officeSimulation.ts";

const STILL = { x: 0, z: 0 };
const STEP = 0.05;

export const agent = (id: string, change: Partial<Agent> = {}): Agent => ({
  id, source: "t", name: id, leadId: null, projectId: null, project: null, model: null, state: "working",
  since: "1", createdAt: id, signedOffAt: null, hidden: false, reachable: true, url: null, ...change,
});
export const listOf = (...agents: Agent[]) => new Map(agents.map((one) => [one.id, one]));

export class TestOffice {
  readonly simulation: OfficeSimulation;
  readonly happened: Happening[] = [];

  constructor({ random = () => 0.99, agents = [] }: { random?: () => number; agents?: Agent[] } = {}) {
    this.simulation = new OfficeSimulation(random);
    this.simulation.sync(listOf(...agents), { atOnce: true });
  }

  /** What happened so far, without what goes on and on. */
  get story(): string[] {
    return this.happened.map(({ what }) => what).filter((what) => !["crackle", "alarm", "hiss", "cheer"].includes(what));
  }

  run(seconds: number): void {
    for (let passed = 0; passed < seconds; passed += STEP) this.simulation.update(STEP, STILL);
    this.happened.push(...this.simulation.takeHappenings());
  }

  /** At a desk, on the side of the room given, looking that way. */
  standAt(desk: number, dx: number, dz: number, facing: number): void {
    const { x, z } = this.simulation.layout.desks[desk]!.at;
    this.simulation.you.standAt({ x: x + dx, z: z + dz, facing });
  }
}

/** Numbers from 0 up to 1 that are the same every time. */
export function dice(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}
