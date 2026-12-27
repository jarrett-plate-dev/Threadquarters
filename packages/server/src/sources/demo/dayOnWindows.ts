import type { PretendTeam } from "./pretendTeam.ts";
import { EFFORTS, type Scene } from "./scene.ts";

/** One of everything: people at work, helpers coming and going, a question, a failure and finished work. */
export const DAY_ON_WINDOWS: Scene = {
  projects: [
    { id: "shop", name: "Web shop", folder: "C:/demo/shop", usualModel: "pretend/large" },
    { id: "app", name: "Phone app", folder: "C:/demo/app", usualModel: "pretend/small" },
    { id: "tools", name: "Back office", folder: "C:/demo/tools", usualModel: "pretend/large" },
  ],
  models: [
    { id: "pretend/large", name: "Pretend Large", provider: "Pretend", efforts: EFFORTS },
    { id: "pretend/small", name: "Pretend Small", provider: "Pretend", efforts: [] },
    { id: "other/large", name: "Other Large", provider: "Another maker", efforts: EFFORTS },
  ],
  branches: {
    shop: ["main", "develop", "feature/refunds"],
    app: ["trunk"],
  },
  pictures: ["address-gone.png"],
  play,
};

function play(team: PretendTeam): void {
  team.hire({ name: "Dark mode", projectId: "app", state: "finished", hoursAgo: 50, signedOff: true });
  team.hire({ name: "Faster start-up", projectId: "app", state: "finished", hoursAgo: 0.2, signedOff: true });

  const notes = team.hire({ name: "Release notes for 2.4", projectId: "shop", state: "finished", hoursAgo: 1 });
  team.say("you", notes, "Write the release notes for 2.4.");
  team.say(notes, "you", "Reading what changed since 2.3.", { isOnTheWay: true });
  team.say(notes, "you", "Forty commits, and nine of them matter to a shop owner.", { isOnTheWay: true });
  team.say(notes, "you", "The release notes are in `CHANGELOG.md`.\n\n## Recommendations\n\n- Mention the new refund rule on the help page, because support gets asked about it.\n- Send the notes to the shop owners a day before the release.");

  fixCheckout(team);
  speedUpSearch(team);
  importOrders(team);
  writeRefundEmails(team);
}

/** Goes on all day. */
function writeRefundEmails(team: PretendTeam): void {
  const lead = team.hire({ name: "Refund emails", projectId: "shop", hoursAgo: 0.4 });
  team.say("you", lead, "Send people an email when their refund is on its way.");
  team.say(lead, "you", "The mail templates live in `src/mail`. I'll make one for refunds and wire it up.", { isOnTheWay: true });
  team.getTo(lead, 3, 7);
  team.keepAt(lead, [
    { kind: "edit", label: "src/mail/refund.html" },
    { kind: "edit", label: "src/mail/sendRefund.ts" },
    { kind: "search", label: "sendMail" },
    { kind: "edit", label: "src/orders/refund.ts" },
  ]);
}

function importOrders(team: PretendTeam): void {
  const lead = team.hire({ name: "Import the old orders", projectId: "tools", hoursAgo: 3 });
  team.say("you", lead, "Bring the orders of the old shop over.");
  team.busyWith(lead, { kind: "command", label: "npm run import -- orders.csv" });
  team.getTo(lead, 2, 6);
  team.stumble(lead, { kind: "failed", times: 3, last: "npm run import -- orders.csv" });
  team.stumble(lead, { kind: "condensed", times: 1 });
  team.later(lead, 9, () => team.speak(lead, "you", "The import stopped at line 20,418. The old shop allowed orders without a customer.", () => team.become(lead, "failed")));
}

function fixCheckout(team: PretendTeam): void {
  const lead = team.hire({ name: "Checkout form loses the address", projectId: "shop", hoursAgo: 0.1 });
  team.say("you", lead, `The checkout form forgets the address when a card is refused. Find out why and fix it.\n\n${team.show("The checkout after a refused card", "address-gone.png")}`);
  team.say(lead, "you", "I'll look at every form that shares this code first, then fix the cause.");
  team.busyWith(lead, { kind: "search", label: "useCheckoutForm" });
  team.getTo(lead, 1, 5);

  const help = (name: string, order: string, report: string, seconds: number) => {
    const helper = team.hire({ name, projectId: "shop", leadId: lead });
    team.say(lead, helper, order);
    team.busyWith(helper, { kind: "search", label: "src/forms" });
    team.later(helper, seconds, () => team.speak(helper, lead, report, () => team.become(helper, "finished")));
  };
  team.later(lead, 6, () => {
    team.busyWith(lead, { kind: "helper", label: "two helpers" });
    team.getTo(lead, 2, 5);
    help("Find every form", "List every form that uses `useCheckoutForm`.", "Three forms use it: checkout, guest checkout and the address book. Only checkout resets after an error.", 22);
    help("Read the tests", "Which tests cover a refused card?", "None of them. The nearest one is `checkout.test.ts`, which only pays with a good card.", 30);
  });
  team.later(lead, 48, () =>
    team.speak(
      lead,
      "you",
      "Fixed. The form was built again after every answer from the bank, so it lost what you typed. It now keeps the address, and a new test pays with a refused card.\n\n## Next steps\n\n1. Do the same for guest checkout, which has the same weak spot.\n2. Consider saving the address while people type.",
      () => team.become(lead, "finished"),
    ),
  );
}

function speedUpSearch(team: PretendTeam): void {
  const lead = team.hire({ name: "Search page is slow", projectId: "tools", hoursAgo: 0.05 });
  team.say("you", lead, "Searching orders takes four seconds. Get it under one.");
  team.busyWith(lead, { kind: "command", label: "npm run bench -- search" });
  team.stumble(lead, { kind: "waited", minutes: 2 });
  team.later(lead, 14, () =>
    team.speak(lead, "you", "Two ways to do this. Should I add an index, which makes saving a little slower, or keep the last results in memory?", () =>
      team.become(lead, "waiting"),
    ),
  );
}
