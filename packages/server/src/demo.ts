/**
 * The office with pretend teams: nothing is real, nothing is saved, nothing costs anything.
 * It opens with both teams. With `alone` only the first one is there, and with `empty` nobody is,
 * as on the day you get the office. Then you connect them yourself, the same way as real ones.
 */
import type { Tool } from "./agents/switchboard.ts";
import { openOffice } from "./office.ts";
import { DAY_ON_WINDOWS } from "./sources/demo/dayOnWindows.ts";
import { EVENING_ON_THE_MAC } from "./sources/demo/eveningOnTheMac.ts";
import { PretendCommands } from "./sources/demo/pretendCommands.ts";
import { PretendStenographer } from "./sources/demo/pretendStenographer.ts";
import { PretendTeam } from "./sources/demo/pretendTeam.ts";
import type { Scene } from "./sources/demo/scene.ts";

function pretend(id: string, place: string, scene: Scene): Tool {
  const team = new PretendTeam(id, place, scene);
  return { source: team, commands: new PretendCommands(team) };
}

const windows = pretend("demo", "Windows", DAY_ON_WINDOWS);
const isAsked = (word: string) => process.argv.includes(word);
let mac = isAsked("empty") || isAsked("alone") ? null : pretend("demo-mac", "Mac", EVENING_ON_THE_MAC);

async function connectMac(place: string): Promise<Tool> {
  if (mac && mac.source.place !== place) throw new Error(`The demo has only one other computer, and ${mac.source.place} is here already.`);
  mac ??= pretend("demo-mac", place, EVENING_ON_THE_MAC);
  return mac;
}

await openOffice({
  tools: [...(isAsked("empty") ? [] : [windows]), ...(mac ? [mac] : [])],
  connector: {
    guide: {
      tool: "T3 Code",
      here: { source: windows.source.id, place: windows.source.place, about: "This is the demo, so whoever comes in is pretend." },
      command: "make-a-link",
      needs: "In the demo any link will do, and whoever comes in is pretend too.",
    },
    connectHere: async () => windows,
    connect: connectMac,
  },
  stenographer: new PretendStenographer(),
  databaseFile: ":memory:",
  // To try everything in the shop.
  coins: 9000,
});
