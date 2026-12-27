/** What tools/assets/build_sounds.py makes, with how many versions there are of each. */
export const SOUNDS = {
  step: 5, "door-open": 2, "door-close": 3, paper: 3, drawer: 2, "needs-you": 1,
  whoosh: 2, punch: 3, boing: 2, "whistle-up": 2, "whistle-down": 1, crash: 2, glass: 2, splat: 1, twinkle: 1, pop: 2, hammer: 3,
  lift: 2, "put-down": 2, "timer-start": 1, "timer-over": 1, draw: 2, bang: 2, ping: 2, zap: 2, "fall-apart": 2, boot: 1,
  smash: 2, "car-alarm": 1, "flare-up": 1, crackle: 3, "fire-alarm": 1, hiss: 2, "ring-lands": 1, "ring-bell": 1, crowd: 3, knockout: 1,
  coins: 2, liftoff: 1, bag: 3, saw: 1, bubbles: 2, snore: 1, meow: 1, woof: 2, quack: 2, roar: 1, beeps: 1,
} as const;
export type SoundName = keyof typeof SOUNDS;

/** `side` goes from -1, all the way left, to 1. */
export type Play = (sound: SoundName, how?: { volume?: number; side?: number }) => void;
