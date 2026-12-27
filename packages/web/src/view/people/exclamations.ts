import type { Person } from "../../simulation/person.ts";
import { numberOf } from "./numberOf.ts";

const IN_THE_AIR = ["Waaaaah!", "Wheeeee!", "Not agaaain!", "Tell my build I…"];
const BACK_AGAIN = ["Again!", "Worth it.", "Where was I?", "Best break ever.", "I can see my desk from here.", "Back to work, then."];
const REBOOTING = ["Rebooting…", "Backup restored. Mostly.", "Did you just turn me off and on again?", "I'll be back. I am back.", "Loading personality…", "That was my good side."];
const ROBBED = ["Hey! I was using that!", "I hadn't saved!", "That's coming out of your budget.", "Not the good monitor!", "I had forty tabs open!", "It works on THAT machine!"];
const ON_FIRE = ["FIRE!", "My desk!", "This is fine.", "Who deployed on a Friday?!", "Hotfix! HOTFIX!", "Save the snacks!", "It's a feature!"];
const IN_THE_CROWD = ["Finish them!", "Resolve that conflict!", "Use the rebase!", "Ooooh!", "That's a breaking change!", "Left hook! Pre-commit hook!", "Ship it!", "My tokens are on red!", "Blue has better tests!", "Lucky punch!"];
/** Not everybody shouts at the same time. */
const ONE_IN = 4;

/** What somebody calls out because of what you do to them. Another `turn` gives another line. Null when there is nothing the matter. */
export function exclaimedBy({ agent, flight, pose, isProtesting, isPanicking }: Person, turn: number): string | null {
  const pick = numberOf(agent.id) + turn;
  const oneOf = (lines: readonly string[]) => lines[pick % lines.length]!;
  if (flight) return oneOf(IN_THE_AIR);
  if (isProtesting) return oneOf(ROBBED);
  if (isPanicking) return oneOf(ON_FIRE);
  if (pose === "dizzy") return oneOf(BACK_AGAIN);
  if (pose === "reboot") return oneOf(REBOOTING);
  return pose === "cheer" && pick % ONE_IN === 0 ? oneOf(IN_THE_CROWD) : null;
}
