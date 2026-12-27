import { Group, Vector3 } from "three";
import type { Hole } from "@office/core";
import type { Happening } from "../../simulation/happenings.ts";
import type { Pet } from "../../simulation/pets.ts";
import { RING } from "../../simulation/ring.ts";
import { OUTWARDS } from "../../simulation/walls.ts";
import { coins, flash, puffs, twinkle, word, type Act } from "./acts.ts";
import { chunks, confetti, robotParts, sparks } from "./bits.ts";

const HITS = ["POW!", "BAM!", "WHAM!", "BIFF!"];
const SMASHES = ["SMASH!", "CRUNCH!", "KERBLAM!"];
const SAYS: Record<Pet["id"], string> = { cat: "MEOW!", dog: "WOOF!", duck: "QUACK!", "robot-vacuum": "BEEP!", dinosaur: "RAWR!" };
const PLASTER = "#a8a196";
const BRICK = "#7d4a3a";
const GLASS = "#cfe6f2";
const WOOD = "#8a5a34";
const PLASTIC = "#2c2f35";

const oneOf = <T>(all: readonly T[]): T => all[Math.floor(Math.random() * all.length)]!;
const outOf = ({ wall }: Hole): Vector3 => new Vector3(OUTWARDS[wall].x, 0, OUTWARDS[wall].z);

/** Everything that is only there for a laugh: words, dust, bits of wall, bits of robot and a last twinkle. */
export class Cartoon {
  readonly object = new Group();
  readonly #acts = new Map<Act, number>();

  constructor() {
    this.object.add(understudies());
  }

  show(happenings: readonly Happening[]): void {
    for (const act of happenings.flatMap(actsFor)) {
      this.#acts.set(act, 0);
      this.object.add(act.object);
    }
  }

  update(seconds: number): void {
    for (const [act, before] of this.#acts) {
      const passed = before + seconds;
      if (passed < act.seconds) {
        act.play(passed / act.seconds);
        this.#acts.set(act, passed);
      } else {
        this.object.remove(act.object);
        act.strike();
        this.#acts.delete(act);
      }
    }
  }
}

/** One of each that nobody ever sees. The graphics card forgets how to draw something once the last one is gone, and then every kick would stutter. */
function understudies(): Group {
  const nowhere = new Vector3();
  const acts = [word("", nowhere), ...puffs(nowhere, 1, 1), chunks(nowhere, PLASTER, 1), sparks(nowhere, 1), confetti(nowhere)[0]!, robotParts(nowhere)[0]!];
  const backstage = new Group().add(...acts.map(({ object }) => object));
  backstage.visible = false;
  return backstage;
}

function actsFor(happening: Happening): Act[] {
  const at = new Vector3(happening.at.x, happening.height, happening.at.z);
  const above = at.clone().add(new Vector3(0, 0.9, 0));
  switch (happening.what) {
    case "hit":
      return [word(oneOf(HITS), above)];
    case "wall-breaks": {
      const out = outOf(happening.hole);
      return [word("CRASH!", above), ...puffs(at, 9, 1), chunks(at, PLASTER, 22, out), chunks(at, BRICK, 10, out.clone().negate())];
    }
    case "glass-breaks":
      return [word("KRSSH!", above.add(new Vector3(0, 0.3, 0))), chunks(at.add(new Vector3(0, 0.6, 0)), GLASS, 34, outOf(happening.hole).negate())];
    case "splat":
      return [word("SPLAT!", above.add(new Vector3(0, 0.4, 0)))];
    case "thud":
      return [word("BONK!", above)];
    case "star":
      return [twinkle(at)];
    case "back":
      return puffs(at.add(new Vector3(0, 0.7, 0)), 8, 0.75);
    case "hammer":
      return [chunks(at, WOOD, 5)];
    case "repaired":
      return puffs(at, 6, 0.6);
    case "put-down":
      return puffs(at.setY(0.1), 7, 1.1);
    case "bang":
      return [flash(at), ...puffs(at, 3, 0.35), word("BANG!", above)];
    case "ping":
      return [sparks(at, 8), word("PING!", above.add(new Vector3(0, -0.4, 0)))];
    case "zap":
      return [sparks(at, 26), word(happening.isFromBehind ? "TERMINATED!" : "ZAP!", above)];
    case "pop":
      return [...robotParts(at), sparks(at, 18), ...puffs(at, 7, 0.8)];
    case "reboot":
      return puffs(at.add(new Vector3(0, 0.7, 0)), 6, 0.6);
    case "smash":
      return [word(oneOf(SMASHES), above), chunks(at, PLASTIC, 20), chunks(at, GLASS, 14), sparks(at, 20), ...puffs(at, 4, 0.5)];
    case "car-alarm":
      return [word("WEE-OO!", above.add(new Vector3(0, 1, 0)))];
    case "delivery":
      return puffs(at, 6, 0.7);
    case "ignite":
      return [word("FWOOSH!", above), sparks(at, 16)];
    case "crackle":
      return [sparks(at, 5)];
    case "foam":
      return puffs(at.add(new Vector3(0, 0.2, 0)), 9, 0.9);
    case "put-out":
      return [word("PSSSH!", above), ...puffs(at.add(new Vector3(0, 0.3, 0)), 10, 1.1)];
    case "ring-lands":
      return [word("BOOM!", above.add(new Vector3(0, 0.8, 0))), ...puffs(at, 16, RING.width * 0.62)];
    case "bell":
      return [word("DING DING!", above)];
    case "punch":
      return [word(oneOf(HITS), above)];
    case "miss":
      return [word("WHIFF!", above)];
    case "knockout":
      return [word("K.O.!", above.add(new Vector3(0, 0.4, 0))), sparks(at, 22), ...puffs(at, 6, 0.7)];
    case "count":
      return [word(`${happening.count}!`, above)];
    case "victory":
      return confetti(at.add(new Vector3(0, 0.9, 0)));
    case "paid":
      return [coins(happening.coins, at)];
    case "stroked":
      return [word(SAYS[happening.pet], above.add(new Vector3(0, 0.3, 0)))];
    case "liftoff":
      return [word("LIFTOFF!", above.add(new Vector3(0, 1.4, 0.6))), ...puffs(at.setY(0.3), 12, 2)];
    case "swing":
    case "lifted":
    case "draw":
    case "alarm":
    case "hiss":
    case "cheer":
      return [];
  }
}
