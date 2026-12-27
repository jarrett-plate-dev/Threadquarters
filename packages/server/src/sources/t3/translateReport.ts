import { minutesBetween, picturesInWords, type AgentId, type Hiccup, type Report, type Steps } from "@office/core";
import { describe, shorten } from "./translateTalk.ts";
import type { T3TurnItem, ThreadHistory } from "./wire.ts";

const LONGEST_TEXT = 600;
const KEEP_TURNS = 40;

/**
 * Where a thread stands with its last turn. Items come oldest first. T3 only sends the most
 * recent ones, so after hours of work the oldest hiccups are missing here.
 */
export function toReport(agentId: AgentId, { runs, runtimeRequests, plans }: ThreadHistory, items: T3TurnItem[], isBusy: boolean, now: string): Report {
  const turns = runs.filter(({ startedAt }) => startedAt).toSorted((a, b) => a.ordinal - b.ordinal);
  const turn = turns.at(-1);
  const mine = items.filter(({ runId }) => turn && runId === turn.id);
  const startedAt = turn?.startedAt ?? null;
  const endedAt = isBusy ? null : (turn?.completedAt ?? null);
  const doing = mine.findLast(({ status }) => status === "running");
  const lastSaid = items.findLast(({ type, text }) => type === "assistant_message" && text?.trim());
  return {
    agentId,
    task: brief(items.findLast(({ type, createdBy, senderThreadId }) => type === "user_message" && createdBy === "user" && !senderThreadId)?.text),
    startedAt,
    endedAt,
    steps: stepsOf(plans, turn?.id),
    now: isBusy && doing ? describe(doing) : null,
    lastWords: brief(lastSaid?.text),
    hiccups: [...failures(mine), ...waits(runtimeRequests, startedAt, now), ...condensings(mine)],
    earlier: turns
      .slice(0, -1)
      .flatMap(({ status, startedAt, completedAt }) => (status === "completed" && startedAt && completedAt ? [minutesBetween(startedAt, completedAt)] : []))
      .slice(-KEEP_TURNS),
  };
}

function stepsOf(plans: ThreadHistory["plans"], runId: string | undefined): Steps | null {
  // A list from an earlier turn counts as long as it is worked on.
  const list = plans.findLast((plan) => plan.kind === "todo_list" && (plan.runId === runId || plan.status === "active"));
  if (!list?.steps?.length) return null;
  return { done: list.steps.filter(({ status }) => status === "completed").length, all: list.steps.length };
}

function failures(items: T3TurnItem[]): Hiccup[] {
  const failed = items.filter(hasFailed).flatMap((item) => describe(item) ?? []);
  return failed.length > 0 ? [{ kind: "failed", times: failed.length, last: failed.at(-1)!.label }] : [];
}

/** T3 calls a command completed when it ran, also when it ended in an error. */
const hasFailed = ({ type, status, exitCode, outputIndicatesFailure }: T3TurnItem): boolean =>
  status === "failed" || (type === "command_execution" && status === "completed" && ((exitCode ?? 0) !== 0 || outputIndicatesFailure === true));

function waits(requests: ThreadHistory["runtimeRequests"], since: string | null, now: string): Hiccup[] {
  const minutes = requests
    .filter(({ createdAt }) => since !== null && createdAt >= since)
    .reduce((sum, { createdAt, resolvedAt, status }) => sum + (resolvedAt || status === "pending" ? minutesBetween(createdAt, resolvedAt ?? now) : 0), 0);
  return minutes > 0 ? [{ kind: "waited", minutes }] : [];
}

function condensings(items: T3TurnItem[]): Hiccup[] {
  const times = items.filter(({ type }) => type === "compaction").length;
  return times > 0 ? [{ kind: "condensed", times }] : [];
}

const brief = (text: string | null | undefined): string | null => (text?.trim() ? shorten(picturesInWords(text.trim()), LONGEST_TEXT) : null);
