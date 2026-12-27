import { computed, effect, signal, type ReadonlySignal } from "@preact/signals";
import type { RoomAction } from "@office/core";
import type { OfficeSocket } from "../link/officeSocket.ts";
import type { OfficeStore } from "../link/officeStore.ts";
import type { Happening } from "../simulation/happenings.ts";
import type { OfficeSimulation } from "../simulation/officeSimulation.ts";
import { messageOf, type AtHand, type Hands } from "../ui/office.ts";

const NOTICE_MS = 6000;
const NOTHING: AtHand = { piece: null, broken: null, isArmed: false, hasTarget: false, holding: null, computer: null, desk: null, usable: null };

/**
 * What you do to the room with your hands and feet. It happens in the simulation right away, and
 * the server hears about it afterwards, so the room is the same tomorrow and on your phone.
 */
export class Handiwork implements Hands {
  readonly #socket: OfficeSocket;
  readonly #simulation: OfficeSimulation;
  readonly #atHand = signal<AtHand>(NOTHING);
  readonly #notice = signal<string | null>(null);
  /** Actions the server hasn't answered yet. Until then the room is ahead of the store. */
  readonly #unanswered = signal(0);
  #noticeGoes: ReturnType<typeof setTimeout> | undefined;

  constructor({ store, socket }: { store: OfficeStore; socket: OfficeSocket }, simulation: OfficeSimulation) {
    this.#socket = socket;
    this.#simulation = simulation;
    const isUpToDate = computed(() => this.#unanswered.value === 0);
    effect(() => {
      const room = store.room.value;
      if (isUpToDate.value) simulation.arrange(room);
    });
  }

  get atHand(): ReadonlySignal<AtHand> {
    return this.#atHand;
  }

  get notice(): ReadonlySignal<string | null> {
    return this.#notice;
  }

  pickUp = (): void => this.#simulation.pickUp();
  turn = (): void => this.#simulation.turn();
  letGo = (): void => this.#simulation.letGo();
  kick = (): void => this.#simulation.kick();
  repair = (): void => this.#simulation.repair();
  draw = (): void => this.#simulation.draw();
  fire = (): void => this.#simulation.fire();
  grabComputer = (): void => this.#simulation.grabComputer();
  throwComputer = (): void => this.#simulation.throwComputer();
  putComputerBack = (): void => this.#simulation.putComputerBack();
  lightDesk = (): void => this.#simulation.lightDesk();
  putOutFire = (): void => this.#simulation.putOutFire();
  use = (): void => this.#simulation.use();

  putDown = (): void => {
    const done = this.#simulation.putDown();
    if (done) this.#remember({ do: "move-furniture", ...done });
  };

  /** For when your attention goes elsewhere. */
  empty(): void {
    this.#simulation.emptyHands();
  }

  /** Call after every step of the simulation, with what happened in it. */
  update(happenings: readonly Happening[]): void {
    for (const happening of happenings) {
      const { what } = happening;
      if (what === "wall-breaks" || what === "glass-breaks") this.#remember({ do: "break-wall", hole: happening.hole });
      if (what === "repaired") this.#remember({ do: "repair-wall", holeId: happening.hole.id });
    }
    this.#lookAtHand();
  }

  #lookAtHand(): void {
    const { carrying, you } = this.#simulation;
    const now: AtHand = {
      piece: this.#simulation.pieceWithinReach(),
      broken: this.#simulation.brokenWithinReach(),
      isArmed: you.isArmed,
      hasTarget: you.isArmed ? this.#simulation.targetInSight() : this.#simulation.targetWithinReach(),
      holding: carrying && { name: carrying.name, fits: carrying.fits },
      computer: you.isLoaded ? "held" : this.#simulation.computerWithinReach() ? "near" : null,
      desk: this.#simulation.deskWithinReach(),
      usable: this.#simulation.usableWithinReach(),
    };
    if (JSON.stringify(now) !== JSON.stringify(this.#atHand.peek())) this.#atHand.value = now;
  }

  async #remember(action: RoomAction): Promise<void> {
    this.#unanswered.value += 1;
    try {
      await this.#socket.act(action);
    } catch (error) {
      this.#notice.value = messageOf(error);
      clearTimeout(this.#noticeGoes);
      this.#noticeGoes = setTimeout(() => (this.#notice.value = null), NOTICE_MS);
    }
    // When it failed, this puts the room back to how the server knows it.
    this.#unanswered.value -= 1;
  }
}
