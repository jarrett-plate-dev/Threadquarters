import { timeLeft, type AgentId, type WorkOrder } from "@office/core";
import { setTimeout as sleep } from "node:timers/promises";
import type { AgentCommands, Task } from "../../agents/agentCommands.ts";
import type { PretendTeam } from "./pretendTeam.ts";

const REPLY_TO_ANYTHING = "Done, and all 42 tests pass. This is a pretend agent, so nothing really happened. You asked:";
const THINKING_MS = [2_500, 6_000] as const;
const ADVICE = "## Next steps\n\n- Add a test for the empty case before this goes out.";

/** Lets you order the pretend team around. */
export class PretendCommands implements AgentCommands {
  readonly #team: PretendTeam;

  constructor(team: PretendTeam) {
    this.#team = team;
  }

  async ask(id: AgentId, text: string): Promise<void> {
    this.#team.say("you", id, text);
    this.#team.putToWork(id, `${REPLY_TO_ANYTHING}\n\n> ${firstLine(text)}`);
  }

  async askAside(id: AgentId): Promise<string> {
    const [shortest, longest] = THINKING_MS;
    await sleep(shortest + Math.random() * (longest - shortest));
    const report = await this.#team.report(id);
    if (report.endedAt !== null) return "I've stopped. Nothing moves on my side until you give me something new or send me home. (I'm a pretend agent, by the way.)";
    const left = timeLeft(report, new Date().toISOString());
    const guess = left.kind === "steps" && left.minutes !== null ? `about ${left.minutes} more minutes` : "a while, honestly";
    const trouble = report.hiccups.length > 0 ? "A few things failed on the way, and that cost me some time." : "Nothing got in my way so far.";
    return `${report.now ? `I'm on "${report.now.label}" right now.` : "I'm waiting for you."} It will take ${guess}. ${trouble} (I'm a pretend agent, so don't hold me to it.)`;
  }

  async start({ projectId, text, order }: Task): Promise<AgentId> {
    const id = this.#team.hire({ name: firstLine(text).slice(0, 60), projectId, model: order.model });
    this.#team.say("you", id, text);
    this.#team.putToWork(id, `Finished what you put on the board. ${describe(order)}\n\n${ADVICE}`);
    return id;
  }

  async signOff(id: AgentId): Promise<void> {
    this.#team.change(id, { signedOffAt: new Date().toISOString() });
  }

  async reopen(id: AgentId): Promise<void> {
    this.#team.change(id, { signedOffAt: null });
  }

  async archive(id: AgentId): Promise<void> {
    this.#team.change(id, { hidden: true });
  }
}

/** So you can see in the demo that your choices arrived. */
function describe({ model, effort, worktree }: WorkOrder): string {
  const how = `I used ${model ? `\`${model}\`` : "the usual model"}${effort ? ` with ${effort} effort` : ""}`;
  if (worktree === null) return `${how}, in the project's own folder.`;
  return `${how}, in a worktree from \`${worktree.from}\`${worktree.branch ? ` on the branch \`${worktree.branch}\`` : ""}.`;
}

const firstLine = (text: string): string => text.split("\n", 1)[0]!;
