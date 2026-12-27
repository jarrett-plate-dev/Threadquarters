import { minutesBetween, type Report } from "@office/core";

const QUESTION = [
  "We're in a short status meeting. Answer in at most 60 words, the way you would say it out loud:",
  "where are you at, what are you working on right now, roughly how much longer will it take, and did anything slow you down?",
  "Speak as the one who does the work. Don't use any tools and don't change anything.",
].join(" ");

/**
 * What an agent is asked in a meeting. It answers next to its work and may not know yet what it
 * did in the last few minutes, so the office tells it what it saw.
 */
export function statusQuestion({ task, startedAt, endedAt, steps, now, lastWords, hiccups }: Report, time: string): string {
  const seen = [
    task && `You were asked: ${quote(task)}`,
    endedAt ? `You were done ${minutesBetween(endedAt, time)} min ago.` : startedAt && `You have been at it for ${minutesBetween(startedAt, time)} min and you still are.`,
    steps && `${steps.done} of the ${steps.all} steps on your list are done.`,
    now && `Right now: ${now.kind} "${now.label}".`,
    lastWords && `The last thing you said: ${quote(lastWords)}`,
    ...hiccups.map((hiccup) => {
      if (hiccup.kind === "failed") return `${hiccup.times} of the things you ran failed, most recently "${hiccup.last}".`;
      if (hiccup.kind === "waited") return `You waited ${hiccup.minutes} min for an answer.`;
      return "Your memory was full and had to be summed up.";
    }),
  ].filter((line) => line);
  return `${QUESTION}\n\nThis is what the office saw you do, up to this moment:\n${seen.map((line) => `- ${line}`).join("\n")}`;
}

const quote = (text: string): string => `"${text.replace(/\s+/g, " ")}"`;
