import { effect, signal, type ReadonlySignal, type Signal } from "@preact/signals";
import type { Station } from "@office/core";
import { PRESETS } from "../shared/stations.ts";
import { distance } from "../simulation/geometry.ts";
import type { OfficeSimulation } from "../simulation/officeSimulation.ts";
import { Radio, type Reception } from "../sound/radio.ts";
import type { RadioSet } from "../ui/office.ts";

/** In localStorage. */
const REMEMBERED = "agent-office-radio";
const MOST_REMEMBERED = 6;

interface Memory {
  station: Station;
  volume: number;
  found: Station[];
}

/**
 * The radio by the couch. What it plays is up to each device: turning it on here leaves your phone
 * silent. It never starts by itself, but knows the last station.
 */
export class CouchRadio implements RadioSet {
  readonly station: ReadonlySignal<Station>;
  readonly reception: ReadonlySignal<Reception>;
  readonly volume: Signal<number>;
  readonly found: ReadonlySignal<Station[]>;
  readonly canSetVolume = Radio.canSetVolume;
  readonly #station: Signal<Station>;
  readonly #found: Signal<Station[]>;
  readonly #radio: Radio;
  readonly #simulation: OfficeSimulation;

  constructor(simulation: OfficeSimulation, isQuiet: ReadonlySignal<boolean>) {
    this.#simulation = simulation;
    const memory = recall();
    this.station = this.#station = signal(memory.station);
    this.found = this.#found = signal(memory.found);
    this.volume = signal(memory.volume);
    const reception = signal<Reception>("off");
    this.reception = reception;
    this.#radio = new Radio((now) => (reception.value = now));
    effect(() => {
      this.#radio.muted = isQuiet.value;
    });
    effect(() => {
      const [station, volume, found] = [this.station.value, this.volume.value, this.found.value];
      this.#radio.volume = volume;
      localStorage.setItem(REMEMBERED, JSON.stringify({ station, volume, found } satisfies Memory));
    });
  }

  turnOn = (station: Station): void => {
    this.#station.value = station;
    if (!PRESETS.some((preset) => preset.station.id === station.id)) {
      this.#found.value = [station, ...this.found.value.filter(({ id }) => id !== station.id)].slice(0, MOST_REMEMBERED);
    }
    this.#radio.play(station);
  };

  turnOff = (): void => this.#radio.stop();

  hush = (): void => this.#radio.hush();

  /** Call after every step of the simulation. */
  update(): void {
    const { you, layout } = this.#simulation;
    this.#radio.listenFrom(distance(you.position, layout.spots.get("radio")!));
  }
}

function recall(): Memory {
  const fresh: Memory = { station: PRESETS[0]!.station, volume: 0.6, found: [] };
  try {
    return { ...fresh, ...(JSON.parse(localStorage.getItem(REMEMBERED) ?? "{}") as Partial<Memory>) };
  } catch {
    return fresh;
  }
}
