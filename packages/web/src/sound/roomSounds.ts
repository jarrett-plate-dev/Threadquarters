import { HALVES, type AgentId, type Half } from "@office/core";
import { DOORS, ROOM } from "../simulation/floorPlan.ts";
import { distance, type Point } from "../simulation/geometry.ts";
import type { Happening } from "../simulation/happenings.ts";
import type { OfficeSimulation } from "../simulation/officeSimulation.ts";
import type { Pet } from "../simulation/pets.ts";
import type { Pose } from "../simulation/pose.ts";
import type { Play, SoundName } from "./sounds.ts";

/** Metres between two footfalls. */
const STEP: Partial<Record<Pose, number>> = { walk: 0.72, carry: 0.72, haul: 0.72, prowl: 0.72, run: 1.1 };
const ON_BEGINNING: Partial<Record<Pose, SoundName>> = { post: "paper", file: "drawer" };
/** At the punching bag. In the ring it depends on whether they hit anything. */
const AT_THE_BAG: Partial<Record<Pose, SoundName>> = { "one-two": "bag", "body-hook": "bag", uppercut: "bag" };
/** What goes on and on, all day long. So you only hear it from close by. */
const NOISES: Partial<Record<Pose, { sound: SoundName; every: number; loudness: number }>> = {
  forge: { sound: "hammer", every: 1.2, loudness: 0.3 },
  saw: { sound: "saw", every: 1.2, loudness: 0.35 },
  weld: { sound: "crackle", every: 0.9, loudness: 0.4 },
  mix: { sound: "bubbles", every: 3.2, loudness: 0.4 },
  lie: { sound: "snore", every: 5, loudness: 0.5 },
};
/** In metres. */
const CLOSE_BY = 4;
const BOUNCING = 0.25;
const TOO_SOFT = 0.02;
const ON_ENDING: Partial<Record<Pose, SoundName>> = { file: "drawer" };
/** Somebody this far away sounds half as loud. */
const HALF_AS_LOUD = 3;
const ALL_THE_WAY_ASIDE = 9;
const THEIR_STEPS = 0.6;
/** Somebody going through a wall is heard everywhere, and so is a shot. */
const LEAST_OF_A_CRASH = 0.45;

const VOICES: Record<Pet["id"], SoundName> = { cat: "meow", dog: "woof", duck: "quack", dinosaur: "roar", "robot-vacuum": "beeps" };

const soundsOf = (happening: Happening): readonly SoundName[] => (happening.what === "stroked" ? [VOICES[happening.pet]] : SOUNDS_OF[happening.what]);

const SOUNDS_OF: Record<Exclude<Happening["what"], "stroked">, readonly SoundName[]> = {
  swing: ["whoosh"],
  hit: ["punch", "whistle-up"],
  thud: ["boing"],
  "wall-breaks": ["crash"],
  "glass-breaks": ["glass"],
  splat: ["splat", "whistle-down"],
  star: ["twinkle"],
  back: ["pop"],
  hammer: ["hammer"],
  repaired: ["put-down"],
  lifted: ["lift"],
  "put-down": ["put-down"],
  draw: ["draw"],
  bang: ["bang"],
  ping: ["ping"],
  zap: ["zap"],
  pop: ["fall-apart"],
  reboot: ["boot"],
  smash: ["smash"],
  "car-alarm": ["car-alarm"],
  delivery: ["whistle-down", "put-down"],
  ignite: ["flare-up"],
  crackle: ["crackle"],
  alarm: ["fire-alarm"],
  foam: ["hiss"],
  hiss: ["hiss"],
  "put-out": ["hiss"],
  "ring-lands": ["ring-lands"],
  bell: ["ring-bell"],
  punch: ["punch"],
  miss: ["whoosh"],
  cheer: ["crowd"],
  knockout: ["knockout"],
  victory: ["crowd", "twinkle"],
  count: ["hammer"],
  paid: ["coins"],
  liftoff: ["liftoff"],
};

interface Heard {
  position: Point;
  pose: Pose;
  /** In metres. */
  sinceStep: number;
  /** In seconds. */
  sinceNoise: number;
  height: number;
  /** On a trampoline. */
  isFalling: boolean;
}

/** You and the people are both. */
interface Somebody {
  position: Point;
  pose: Pose;
  isSettled: boolean;
  /** Of their feet, in metres. */
  height: number;
}

const heardFirst = ({ position, pose, height }: Somebody): Heard => ({ position, pose, sinceStep: 0, sinceNoise: 0, height, isFalling: false });

/** What there is to hear in the room from where you stand: steps, the doors, paper, drawers, and the nonsense you get up to. */
export class RoomSounds {
  readonly #simulation: OfficeSimulation;
  readonly #play: Play;
  readonly #people = new Map<AgentId, Heard>();
  #you: Heard;
  readonly #openDoors = new Set<Half>();

  constructor(simulation: OfficeSimulation, play: Play) {
    this.#simulation = simulation;
    this.#play = play;
    this.#you = heardFirst(simulation.you);
  }

  /** Call after every step of the simulation, with what happened in it. */
  update(seconds: number, happenings: readonly Happening[]): void {
    for (const happening of happenings) for (const sound of soundsOf(happening)) this.#playAt(happening.at, sound, 1, LEAST_OF_A_CRASH);
    const { you, people } = this.#simulation;
    this.#you = this.#listenTo(this.#you, seconds, you, 1);
    for (const id of this.#people.keys()) if (!people.has(id)) this.#people.delete(id);
    for (const [id, person] of people) {
      this.#people.set(id, this.#listenTo(this.#people.get(id) ?? heardFirst(person), seconds, person, THEIR_STEPS));
    }
    for (const half of HALVES) this.#listenToDoor(half, this.#simulation.isDoorOpen(half));
  }

  #listenTo(before: Heard, seconds: number, now: Somebody, loudness: number): Heard {
    const { position, pose, isSettled, height } = now;
    if (pose !== before.pose) {
      const sound = (isSettled ? AT_THE_BAG[pose] : undefined) ?? ON_BEGINNING[pose] ?? ON_ENDING[before.pose];
      if (sound) this.#playAt(position, sound, 1);
      before = heardFirst(now);
    }
    if (before.isFalling && height > before.height) this.#playCloseBy(position, "boing", BOUNCING);
    return { position, pose, sinceStep: this.#walk(before, position, loudness), sinceNoise: this.#makeNoise(before, seconds, position), height, isFalling: height < before.height };
  }

  /** Tells how far they came since their last step. */
  #walk({ position: from, pose, sinceStep }: Heard, position: Point, loudness: number): number {
    const step = STEP[pose];
    if (!step) return 0;
    const walked = sinceStep + distance(from, position);
    if (walked < step) return walked;
    this.#playAt(position, "step", loudness);
    return walked % step;
  }

  /** Tells how long it has been quiet. */
  #makeNoise({ pose, sinceNoise }: Heard, seconds: number, position: Point): number {
    const noise = NOISES[pose];
    if (!noise) return 0;
    const quietFor = sinceNoise + seconds;
    if (quietFor < noise.every) return quietFor;
    this.#playCloseBy(position, noise.sound, noise.loudness);
    return 0;
  }

  #playCloseBy(place: Point, sound: SoundName, loudness: number): void {
    if (distance(place, this.#simulation.you.position) < CLOSE_BY) this.#playAt(place, sound, loudness);
  }

  #listenToDoor(half: Half, isOpen: boolean): void {
    if (isOpen === this.#openDoors.has(half)) return;
    this.#playAt({ x: DOORS[half].x, z: ROOM.minZ }, isOpen ? "door-open" : "door-close", 1);
    if (isOpen) this.#openDoors.add(half);
    else this.#openDoors.delete(half);
  }

  #playAt(place: Point, sound: SoundName, loudness: number, atLeast = 0): void {
    const { position } = this.#simulation.you;
    const away = distance(place, position) / HALF_AS_LOUD;
    const side = (place.x - position.x) / ALL_THE_WAY_ASIDE;
    const volume = Math.max(atLeast, loudness / (1 + away * away));
    if (volume > TOO_SOFT) this.#play(sound, { volume, side: Math.max(-1, Math.min(1, side)) });
  }
}
