import type { PretendTeam } from "./pretendTeam.ts";
import { EFFORTS, type Scene } from "./scene.ts";

/** A smaller team, where somebody needs you after a while. */
export const EVENING_ON_THE_MAC: Scene = {
  projects: [
    { id: "site", name: "Portfolio site", folder: "/Users/you/site", usualModel: "pretend/small" },
    { id: "music", name: "Music player", folder: "/Users/you/music", usualModel: "pretend/small" },
  ],
  models: [{ id: "pretend/small", name: "Pretend Small", provider: "Pretend", efforts: EFFORTS }],
  branches: { site: ["main"] },
  pictures: ["gallery.png"],
  play,
};

function play(team: PretendTeam): void {
  const gallery = team.hire({ name: "Photo gallery", projectId: "site", state: "finished", hoursAgo: 4 });
  team.say("you", gallery, "Build a gallery for the travel photos.");
  team.say(gallery, "you", `The gallery is on the travel page.\n\n${team.show("The travel page", "gallery.png")}\n\n## Recommendations\n\n- Make the photos smaller before they go online. The largest one is 14 MB.`);

  const player = team.hire({ name: "Player skips the last song", projectId: "music", hoursAgo: 0.1 });
  team.say("you", player, "The last song of every album is skipped. Find out why.");
  team.busyWith(player, { kind: "search", label: "nextTrack" });
  team.later(player, 25, () =>
    team.speak(player, "you", "Found it: the player counts songs from zero, but the album says how many there are. Should it stop after the last song, or start the album again?", () =>
      team.become(player, "waiting"),
    ),
  );

  // These two go on all evening.
  const map = team.hire({ name: "Pick a map for the travel page", projectId: "site", hoursAgo: 0.2 });
  team.say("you", map, "Which map should the travel page use? It has to be free and work on a phone.");
  team.say(map, "you", "I'm comparing four of them, by size, price and how they feel with one thumb.", { isOnTheWay: true });
  team.keepAt(map, [
    { kind: "search", label: "free map tiles for a small site" },
    { kind: "search", label: "map library size compared" },
    { kind: "command", label: "cat package.json" },
  ]);

  const volume = team.hire({ name: "Volume test fails sometimes", projectId: "music", hoursAgo: 0.3 });
  team.say("you", volume, "The volume test fails about once in ten times. Make it stop.");
  team.stumble(volume, { kind: "failed", times: 4, last: "npm test -- volume" });
  team.keepAt(volume, [
    { kind: "command", label: "npm test -- volume" },
    { kind: "command", label: "npm test -- volume --repeat 50" },
    { kind: "edit", label: "test/volume.test.ts" },
  ]);
}
