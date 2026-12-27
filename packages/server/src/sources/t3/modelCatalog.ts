import type { Effort, Model, WorkOrder } from "@office/core";
import type { ConfigItem, ModelSelection, T3Config, T3Model, T3Provider } from "./wire.ts";

/** Some tools call it effort, others reasoning effort. */
const EFFORT = /effort/i;

/** The models one T3 Code offers, and what it does when you don't choose. No networking in here. */
export class ModelCatalog {
  readonly #source: string;
  #config: T3Config | null = null;

  constructor(source: string) {
    this.#source = source;
  }

  apply(item: ConfigItem): void {
    if (item.type === "snapshot") this.#config = item.config;
    else if (this.#config) this.#config = { ...this.#config, ...item.payload };
  }

  models(): Model[] {
    return this.#offers().map(({ provider, model }) => ({
      id: idOf(provider.instanceId, model.slug),
      source: this.#source,
      name: model.name,
      provider: provider.displayName ?? provider.instanceId,
      efforts: effortsOf(model),
    }));
  }

  /** T3's settings as they count for one project. */
  settings(projectId: string): { runtimeMode: string; startFromOrigin: boolean } {
    if (!this.#config) throw new Error("T3 Code hasn't sent its settings yet. Try again in a moment.");
    const { settings } = this.#config;
    const own = settings.projectSettingsOverrides[projectId];
    return {
      runtimeMode: own?.defaultRuntimeMode ?? settings.defaultRuntimeMode,
      startFromOrigin: own?.newWorktreesStartFromOrigin ?? settings.newWorktreesStartFromOrigin,
    };
  }

  /** What an agent gets here when you don't choose. `own` is what the project itself says. */
  usualModel(projectId: string, own: ModelSelection | null): string | null {
    const usual = this.#config && this.#usual(projectId, own);
    return usual ? idOf(usual.instanceId, usual.model) : null;
  }

  /** Your choice in T3's words. */
  choose(order: WorkOrder, projectId: string, own: ModelSelection | null): ModelSelection {
    const usual = this.#usual(projectId, own);
    const id = order.model ?? (usual && idOf(usual.instanceId, usual.model));
    if (id === null) throw new Error("T3 Code has no model ready to use. Check its providers.");
    const offer = this.#offers().find(({ provider, model }) => idOf(provider.instanceId, model.slug) === id);
    if (!offer) throw new Error("That model isn't offered any more. Pick another one.");
    const selection = usual && idOf(usual.instanceId, usual.model) === id ? usual : { instanceId: offer.provider.instanceId, model: offer.model.slug };
    if (order.effort === null) return selection;

    const choice = effortChoice(offer.model);
    if (!choice?.options.some((option) => option.id === order.effort)) throw new Error(`${offer.model.name} can't think that way. Pick another one.`);
    const others = (selection.options ?? []).filter((option) => option.id !== choice.id);
    return { ...selection, options: [...others, { id: choice.id, value: order.effort }] };
  }

  #usual(projectId: string, own: ModelSelection | null): ModelSelection | null {
    const offers = this.#offers();
    const isOffered = (selection: ModelSelection) => offers.some(({ provider, model }) => provider.instanceId === selection.instanceId && model.slug === selection.model);
    const fromSettings = [this.#config?.settings.projectSettingsOverrides[projectId]?.defaultModelSelection, own, this.#config?.settings.defaultModelSelection];
    const chosen = fromSettings.find((selection) => selection != null && isOffered(selection));
    if (chosen) return chosen;
    const offer = offers.find(({ model }) => model.isDefault) ?? offers[0];
    return offer ? { instanceId: offer.provider.instanceId, model: offer.model.slug } : null;
  }

  #offers(): { provider: T3Provider; model: T3Model }[] {
    const ready = (this.#config?.providers ?? []).filter(({ enabled, installed, status }) => enabled && installed && status !== "error");
    return ready.flatMap((provider) => provider.models.map((model) => ({ provider, model })));
  }
}

const idOf = (instanceId: string, slug: string): string => `${instanceId}/${slug}`;

const effortChoice = ({ capabilities }: T3Model) =>
  capabilities?.optionDescriptors?.flatMap(({ id, type, options }) => (type === "select" && options && EFFORT.test(id) ? [{ id, options }] : []))[0];

const effortsOf = (model: T3Model): Effort[] =>
  (effortChoice(model)?.options ?? []).map(({ id, label }) => ({ id, name: label }));
