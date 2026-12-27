import type { AgentId, WorkOrder } from "@office/core";

/** Work for an agent that isn't there yet. */
export interface Task {
  projectId: string;
  text: string;
  order: WorkOrder;
}

/**
 * What the office can ask a tool to do. Kept apart from AgentSource, so watching never needs
 * the right to change anything. Every method throws an Error whose message the user can read.
 */
export interface AgentCommands {
  /** Say something to an agent. If it is waiting on a question, this is the answer. */
  ask(id: AgentId, text: string): Promise<void>;
  /** Ask an agent something next to its work, without interrupting it, and wait for the answer. */
  askAside(id: AgentId, text: string): Promise<string>;
  /** Put a new lead to work. */
  start(task: Task): Promise<AgentId>;
  signOff(id: AgentId): Promise<void>;
  reopen(id: AgentId): Promise<void>;
  archive(id: AgentId): Promise<void>;
}
