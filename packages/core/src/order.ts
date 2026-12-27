/** What you can settle before an agent starts: which model it uses and where it works. */
export interface WorkOrder {
  /** A Model's id. Null for the project's usual one. */
  model: string | null;
  /** An Effort's id. Null for the model's usual one. */
  effort: string | null;
  /** Null to work in the project's own folder. */
  worktree: Worktree | null;
}

/** A second copy of the project (a git worktree), so agents don't get in each other's way. */
export interface Worktree {
  /** The branch it starts from. */
  from: string;
  /** The new branch it works on. Null to let the tool think of a name. */
  branch: string | null;
}

/** Everything as usual. */
export const USUAL_ORDER: WorkOrder = { model: null, effort: null, worktree: null };

/** How long a model may think. */
export interface Effort {
  id: string;
  name: string;
}

export interface Model {
  id: string;
  source: string;
  name: string;
  /** Who makes it run, such as "Claude" or "Codex". */
  provider: string;
  /** Empty when there is nothing to choose. */
  efforts: Effort[];
}
