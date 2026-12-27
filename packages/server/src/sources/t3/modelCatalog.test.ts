import { beforeEach, describe, expect, it } from "vitest";
import { ModelCatalog } from "./modelCatalog.ts";
import { configItemSchema } from "./wire.ts";

const model = (slug: string, change: object = {}) => ({ slug, name: slug.toUpperCase(), capabilities: { optionDescriptors: [] }, ...change });
const thinking = {
  capabilities: {
    optionDescriptors: [
      { id: "fastMode", label: "Fast", type: "boolean" },
      { id: "reasoningEffort", label: "Reasoning", type: "select", options: [{ id: "low", label: "Low" }, { id: "medium", label: "Medium", isDefault: true }] },
    ],
  },
};
/** The shape T3 Code 0.1.16 sends, cut down to what matters. */
const config = (settings: object = {}) => ({
  type: "snapshot",
  config: {
    providers: [
      { instanceId: "codex", displayName: "Codex", enabled: true, installed: false, status: "error", models: [model("gone")] },
      { instanceId: "claude", displayName: "Claude", enabled: true, installed: true, status: "ready", models: [model("small"), model("large", { isDefault: true, ...thinking })] },
    ],
    settings: { defaultModelSelection: null, defaultRuntimeMode: "full-access", newWorktreesStartFromOrigin: true, projectSettingsOverrides: {}, ...settings },
  },
});
const usual = { model: null, effort: null, worktree: null };

let catalog: ModelCatalog;
const hear = (item: object) => catalog.apply(configItemSchema.parse(item));

beforeEach(() => {
  catalog = new ModelCatalog("t3");
});

describe("the models you can pick", () => {
  it("are the ones that are ready to use, with how long they may think", () => {
    hear(config());
    expect(catalog.models()).toEqual([
      { id: "claude/small", source: "t3", name: "SMALL", provider: "Claude", efforts: [] },
      { id: "claude/large", source: "t3", name: "LARGE", provider: "Claude", efforts: [{ id: "low", name: "Low" }, { id: "medium", name: "Medium" }] },
    ]);
  });

  it("reach T3 in its own words", () => {
    hear(config());
    expect(catalog.choose({ ...usual, model: "claude/small" }, "p", null)).toEqual({ instanceId: "claude", model: "small" });
    expect(catalog.choose({ ...usual, effort: "low" }, "p", null)).toEqual({ instanceId: "claude", model: "large", options: [{ id: "reasoningEffort", value: "low" }] });
    expect(() => catalog.choose({ ...usual, model: "codex/gone" }, "p", null)).toThrow(/isn't offered/);
    expect(() => catalog.choose({ ...usual, model: "claude/small", effort: "low" }, "p", null)).toThrow(/can't think that way/);
  });
});

describe("the usual model", () => {
  const small = { instanceId: "claude", model: "small", options: [{ id: "fastMode", value: true }] };

  it("is the project's, then the one from T3's settings, then the provider's", () => {
    hear(config());
    expect(catalog.usualModel("p", null)).toBe("claude/large");
    hear({ type: "settingsUpdated", payload: { settings: config({ defaultModelSelection: small }).config.settings } });
    expect(catalog.usualModel("p", null)).toBe("claude/small");
    expect(catalog.usualModel("p", { instanceId: "claude", model: "large" })).toBe("claude/large");
    expect(catalog.choose(usual, "p", null)).toEqual(small);
  });

  it("is never one that can't run", () => {
    hear(config({ defaultModelSelection: { instanceId: "codex", model: "gone" } }));
    expect(catalog.usualModel("p", null)).toBe("claude/large");
  });

  it("isn't known before T3 has said anything", () => {
    expect(catalog.usualModel("p", null)).toBeNull();
    expect(() => catalog.settings("p")).toThrow(/Try again/);
  });
});

it("lets a project have its own settings", () => {
  hear(config({ projectSettingsOverrides: { careful: { defaultRuntimeMode: "approval-required" } } }));
  expect(catalog.settings("careful")).toEqual({ runtimeMode: "approval-required", startFromOrigin: true });
  expect(catalog.settings("p")).toEqual({ runtimeMode: "full-access", startFromOrigin: true });
});
