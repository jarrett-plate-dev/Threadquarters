import type { WorkKind } from "@office/core";
import { workOfCommand } from "../../agents/workOfCommand.ts";
import type { T3TurnItem } from "./wire.ts";

const LOOKS_SOMETHING_UP = /^(Read|Grep|Glob|LS|WebFetch|WebSearch|ToolSearch|NotebookRead)$/;
const CHANGES_SOMETHING = /^(Edit|MultiEdit|Write|NotebookEdit)$/;
/** Tools from elsewhere have names like `mcp__browser__take_screenshot`. */
const TRIES_IT_OUT = /screenshot|snapshot|preview|browser|playwright|device|console|test/i;
const SEARCHES = /search|read|find|list|fetch|query|docs|get_/i;
const MAKES = /create|edit|update|write|add|spawn|import|generate|set_/i;

/** Which kind of work something in a thread was. Null for talking, thinking and arranging things. */
export function workOf(item: T3TurnItem): WorkKind | null {
  switch (item.type) {
    case "command_execution":
      return typeof item.input === "string" ? workOfCommand(item.input) : null;
    case "file_change":
      return "build";
    case "file_search":
    case "web_search":
      return "research";
    case "dynamic_tool":
      return workOfTool(item.toolName ?? "", item.input);
    default:
      return null;
  }
}

function workOfTool(name: string, input: unknown): WorkKind | null {
  const command = (input as { command?: unknown } | null | undefined)?.command;
  if (typeof command === "string") return workOfCommand(command);
  if (LOOKS_SOMETHING_UP.test(name)) return "research";
  if (CHANGES_SOMETHING.test(name)) return "build";
  if (!name.startsWith("mcp__") || name.startsWith("mcp__t3-code__t3_")) return null;
  const tool = name.split("__").at(-1)!;
  return TRIES_IT_OUT.test(name) ? "test" : SEARCHES.test(tool) ? "research" : MAKES.test(tool) ? "build" : null;
}
