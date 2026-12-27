import type { Person } from "../../simulation/person.ts";
import type { Pose } from "../../simulation/pose.ts";
import { numberOf } from "./numberOf.ts";

/** What goes through somebody's head at this piece. */
export const AT_PIECE: Readonly<Record<string, readonly string[]>> = {
  "punching-bag": ["Take that, legacy code!", "This one's for the flaky test!", "And stay merged!", "Who's undefined NOW?"],
  "tool-chest": ["It was in here somewhere…", "Who keeps 40 stapled bugs?", "Ooh, a sandwich.", "Filed under 'later'.", "Why is there a drawer in this drawer?"],
  "water-cooler": ["Did you hear about the monolith?", "Hydration: 100%.", "They say Dave got archived.", "I don't even have a stomach."],
  fridge: ["Somebody ate my cookies. All of them.", "This yoghurt has version 1.0.", "I labelled it. I LABELLED it."],
  aquarium: ["He's on the main thread too.", "Blub.", "They only cache for three seconds.", "That one looks like the scheduler."],
  "gym-mat": ["Push. Push. Force push.", "One more. For production.", "Forty-one… forty-two…"],
  "dance-floor": ["Oooh, that's my ringtone!", "I call this one the rollback.", "Nobody's watching. Right?", "Moves fast, breaks things."],
  statue: ["All hail the boss.", "They got the chin right.", "One day, one of me."],
  treadmill: ["I'm in a loop!", "Where does this road END?", "Running in the background.", "Ten thousand steps, zero metres."],
  arcade: ["High score!", "It's called research.", "One more life…", "Even here there are bugs."],
  "snack-machine": ["It took my token!", "B4. No. B4! NO!", "Do you take API credits?"],
  "golden-toilet": ["Occupied!", "Core dump in progress.", "Best ideas happen here.", "I'm in a meeting."],
  foosball: ["GOAL!", "No spinning!", "That was a feature!"],
  campfire: ["Once there was a branch nobody merged…", "Anybody got marshmallows?", "And the log… was EMPTY."],
  trampoline: ["Boing!", "I can see the backlog from up here!", "Up! Down! Status page!"],
  "hot-tub": ["It's a hot fix.", "I'm soaking up the context.", "Is this waterproof? Am I?"],
};

/** The same, by what they do. */
const WHILE: Partial<Readonly<Record<Pose, readonly string[]>>> = {
  lie: ["Zzz… merge… conflict…", "Five more minutes.", "Zzz… it works on… my machine…", "Zzz… no… not the regex…", "Counting electric sheep."],
  browse: ["A, B, C… where's 'undefined'?", "Has anybody read this one?", "Aha! No. Aha? No.", "Shh. This is a library."],
  study: ["The docs say it's obvious.", "Chapter 9: 'Good luck.'", "I'm on page 404.", "Interesting… and deprecated."],
  forge: ["If in doubt, hit it harder.", "Measure never, cut twice.", "Bang! Compiled.", "It's supposed to rattle."],
  saw: ["Cutting scope.", "Almost through the monolith!", "Removing a dependency…"],
  weld: ["Hot reload!", "Now it's tightly coupled.", "Don't look at it directly."],
  mix: ["One drop of coffee, two of regret…", "It's green! Is green good?", "Do NOT drink the sample.", "Works in vitro."],
  peer: ["I see a bug. It waves.", "Tiny. Very tiny. Still a bug.", "Enhance!"],
};

/** Now and then, and not everybody at the same time. */
const EVERY_SECONDS = 15;
const FOR_SECONDS = 4.5;
const ONE_IN = 2;

/** What somebody mumbles to themselves while they are away from their desk. Mostly nothing. */
export function mutteredBy({ agent, pose, pastime, isSettled, isListening }: Person, time: number): string | null {
  if (!isSettled || isListening) return null;
  const lines = (pastime && AT_PIECE[pastime.piece]) ?? WHILE[pose];
  const number = numberOf(agent.id);
  const own = time + (number % EVERY_SECONDS);
  const turn = number + Math.floor(own / EVERY_SECONDS);
  return lines && own % EVERY_SECONDS < FOR_SECONDS && turn % ONE_IN === 0 ? lines[Math.floor(turn / ONE_IN) % lines.length]! : null;
}
