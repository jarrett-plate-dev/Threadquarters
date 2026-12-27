import type { Model, Project, WorkOrder } from "@office/core";
import { useEffect, useState } from "preact/hooks";
import { messageOf, useOffice } from "../office.ts";
import { Problem } from "../shared/panel.tsx";

type Change = (next: (order: WorkOrder) => WorkOrder) => void;

/** False while it isn't clear yet which branch a worktree starts from. */
export const isComplete = ({ worktree }: WorkOrder): boolean => worktree === null || worktree.from !== "";

/** Your choice in a few words. Null when everything is as usual. */
export function describeOrder({ model, effort, worktree }: WorkOrder, models: Model[]): string | null {
  const chosen = models.find(({ id }) => id === model);
  const thinking = models.flatMap(({ efforts }) => efforts).find(({ id }) => id === effort);
  const where = worktree && `worktree ${worktree.branch ? `${worktree.branch} ` : ""}from ${worktree.from}`;
  const parts = [chosen?.name ?? model, thinking && `${thinking.name} effort`, where].filter(Boolean);
  return parts.length === 0 ? null : parts.join(", ");
}

/** Every team's projects, under the name of its computer when there are several. */
export function ProjectSelect({ project, pick }: { project: Project | null; pick: (project: Project | null) => void }) {
  const { store, marks } = useOffice();
  const projects = store.projects.value;
  const keyOf = ({ source, id }: Project) => `${source} ${id}`;
  const optionsFor = (some: Project[]) =>
    some.map((one) => (
      <option key={keyOf(one)} value={keyOf(one)}>
        {one.name}
      </option>
    ));
  const places = [...marks.value].map(([source, { place }]) => ({ place, own: projects.filter((one) => one.source === source) }));
  return (
    <select
      aria-label="Project"
      value={project ? keyOf(project) : ""}
      onChange={({ currentTarget: { value } }) => pick(projects.find((one) => keyOf(one) === value) ?? null)}
    >
      <option value="">No project yet</option>
      {places.length === 0
        ? optionsFor(projects)
        : places.map(({ place, own }) => (
            <optgroup key={place} label={place}>
              {optionsFor(own)}
            </optgroup>
          ))}
    </select>
  );
}

interface Choices {
  /** The team it is for. */
  source: string;
  project: Project | null;
  order: WorkOrder;
  change: Change;
}

/** How the agent should work: its model, how long it may think, and where. */
export function WorkOrderFields({ source, project, order, change }: Choices) {
  const models = useOffice().store.models.value.filter((model) => model.source === source);
  const usual = models.find(({ id }) => id === project?.usualModel);
  const modelOf = (id: string | null) => (id === null ? usual : models.find((model) => model.id === id));
  const efforts = modelOf(order.model)?.efforts ?? [];
  const pickModel = (id: string | null) =>
    change((now) => ({ ...now, model: id, effort: modelOf(id)?.efforts.some((effort) => effort.id === now.effort) ? now.effort : null }));

  return (
    <>
      <select aria-label="Model" value={order.model ?? ""} onChange={({ currentTarget }) => pickModel(currentTarget.value || null)}>
        <option value="">Usual model{usual ? ` (${usual.name})` : ""}</option>
        <ModelOptions models={models} />
      </select>
      <div class="note-form-row">
        {efforts.length > 0 && (
          <select aria-label="Effort" value={order.effort ?? ""} onChange={({ currentTarget: { value } }) => change((now) => ({ ...now, effort: value || null }))}>
            <option value="">Usual effort</option>
            {efforts.map(({ id, name }) => (
              <option key={id} value={id}>
                {name} effort
              </option>
            ))}
          </select>
        )}
        <select
          aria-label="Where to work"
          title={project ? "" : "Pick a project first"}
          disabled={!project}
          value={order.worktree ? "apart" : "folder"}
          onChange={({ currentTarget: { value } }) => change((now) => ({ ...now, worktree: value === "apart" ? { from: "", branch: null } : null }))}
        >
          <option value="folder">Project folder</option>
          <option value="apart">Own worktree</option>
        </select>
      </div>
      {project && order.worktree && <WorktreeFields key={project.id} project={project} worktree={order.worktree} change={change} />}
    </>
  );
}

/** In groups when they come from more than one maker. */
function ModelOptions({ models }: { models: Model[] }) {
  const optionsFor = (some: Model[]) =>
    some.map(({ id, name }) => (
      <option key={id} value={id}>
        {name}
      </option>
    ));
  const byProvider = Map.groupBy(models, ({ provider }) => provider);
  if (byProvider.size < 2) return <>{optionsFor(models)}</>;
  return (
    <>
      {[...byProvider].map(([provider, some]) => (
        <optgroup key={provider} label={provider}>
          {optionsFor(some)}
        </optgroup>
      ))}
    </>
  );
}

function WorktreeFields({ project, worktree, change }: { project: Project; worktree: NonNullable<WorkOrder["worktree"]>; change: Change }) {
  const { branches, problem } = useBranches(project);
  const set = (part: Partial<typeof worktree>) => change((now) => (now.worktree ? { ...now, worktree: { ...now.worktree, ...part } } : now));
  useEffect(() => {
    if (branches && !branches.includes(worktree.from)) set({ from: branches[0] ?? "" });
  }, [branches]);

  if (problem !== null) return <Problem text={problem} />;
  if (branches === null) return <p class="note-form-hint">Looking up the branches…</p>;
  if (branches.length === 0) return <Problem text="This project has no git branches, so an agent can only work in its folder." />;
  return (
    <div class="note-form-row">
      <select aria-label="Start from branch" value={worktree.from} onChange={({ currentTarget }) => set({ from: currentTarget.value })}>
        {branches.map((name) => (
          <option key={name} value={name}>
            from {name}
          </option>
        ))}
      </select>
      <input
        type="text"
        aria-label="Name of the new branch"
        placeholder="New branch (auto)"
        title="Leave it empty and it gets a name by itself"
        autocomplete="off"
        spellcheck={false}
        value={worktree.branch ?? ""}
        onInput={({ currentTarget }) => set({ branch: currentTarget.value.trim() || null })}
      />
    </div>
  );
}

/** Asked each time, because branches come and go. */
function useBranches({ source, id }: Project): { branches: string[] | null; problem: string | null } {
  const { socket } = useOffice();
  const [answer, setAnswer] = useState<{ branches: string[] | null; problem: string | null }>({ branches: null, problem: null });
  useEffect(() => {
    let isWanted = true;
    const take = (next: typeof answer) => isWanted && setAnswer(next);
    socket.readBranches(source, id).then(
      (branches) => take({ branches, problem: null }),
      (error: unknown) => take({ branches: null, problem: messageOf(error) }),
    );
    return () => {
      isWanted = false;
    };
  }, [source, id]);
  return answer;
}
