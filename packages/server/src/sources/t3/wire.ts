/**
 * The parts of T3 Code's live feed the office reads. The feed has no public documentation
 * (written against T3 Code 0.1.16, orchestration protocol 2), so everything is checked here
 * and fields we don't use are ignored.
 */
import { z } from "zod";

export const ORCHESTRATION_PROTOCOL = "2";

const time = z.string();

export const threadSchema = z.object({
  id: z.string(),
  creationSource: z.string().nullish(),
  projectId: z.string(),
  title: z.string(),
  modelSelection: z.object({ model: z.string() }).nullish(),
  lineage: z.object({
    parentThreadId: z.string().nullable(),
    relationshipToParent: z.string().nullable(),
    rootThreadId: z.string(),
    sideChat: z.boolean().nullish(),
    workflowStep: z.boolean().nullish(),
  }),
  status: z.string(),
  activityRunStatus: z.string().nullish(),
  activityRunStartedAt: time.nullish(),
  latestRunStartedAt: time.nullish(),
  latestRunCompletedAt: time.nullish(),
  pendingRuntimeRequest: z.object({ kind: z.string(), createdAt: time }).nullish(),
  hasActionableProposedPlan: z.boolean().nullish(),
  pendingBackgroundTasks: z.array(z.unknown()).default([]),
  createdAt: time,
  updatedAt: time,
  archivedAt: time.nullish(),
  settledAt: time.nullish(),
  snoozedUntil: time.nullish(),
  deletedAt: time.nullish(),
});
export type T3Thread = z.infer<typeof threadSchema>;

/** A model and its options, the way T3 passes them around. */
const modelSelectionSchema = z.object({
  instanceId: z.string(),
  model: z.string(),
  options: z.array(z.object({ id: z.string(), value: z.unknown() })).optional(),
});
export type ModelSelection = z.infer<typeof modelSelectionSchema>;

const projectSchema = z.object({
  id: z.string(),
  title: z.string(),
  workspaceRoot: z.string(),
  defaultModelSelection: modelSelectionSchema.nullish(),
  archivedAt: time.nullish(),
});
export type T3Project = z.infer<typeof projectSchema>;

const location = z.enum(["active", "archive"]);

export const shellItemSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("snapshot"),
    snapshot: z.object({ threads: z.array(threadSchema), projects: z.array(projectSchema) }),
    /** Present on follow-up snapshots that only bring project news; their thread list is empty. */
    resolvedRepositoryIdentityRoots: z.array(z.string()).optional(),
  }),
  z.object({ kind: z.literal("thread.updated"), location, thread: threadSchema }),
  z.object({ kind: z.literal("thread.removed"), location, threadId: z.string() }),
  z.object({ kind: z.literal("project.updated"), project: projectSchema }),
  z.object({ kind: z.literal("project.removed"), projectId: z.string() }),
]);
export type ShellItem = z.infer<typeof shellItemSchema>;

/** One thing that happened in a thread. Which fields are there depends on `type`. */
export const turnItemSchema = z.object({
  id: z.string(),
  runId: z.string().nullish(),
  type: z.string(),
  status: z.string(),
  title: z.string().nullish(),
  startedAt: time.nullish(),
  completedAt: time.nullish(),
  updatedAt: time,
  // user_message, assistant_message, reasoning
  text: z.string().nullish(),
  streaming: z.boolean().nullish(),
  createdBy: z.string().nullish(),
  senderThreadId: z.string().nullish(),
  attachments: z.array(z.object({ type: z.string(), id: z.string(), name: z.string().nullish() })).nullish(),
  // notification
  summary: z.string().nullish(),
  // proposed_plan
  markdown: z.string().nullish(),
  // user_input_request
  requestId: z.string().nullish(),
  questions: z.array(z.object({ id: z.string(), question: z.string(), options: z.array(z.object({ label: z.string() })).nullish() })).nullish(),
  // command_execution, file_change, file_search, dynamic_tool
  input: z.unknown().optional(),
  exitCode: z.number().nullish(),
  outputIndicatesFailure: z.boolean().nullish(),
  fileName: z.string().nullish(),
  pattern: z.string().nullish(),
  toolName: z.string().nullish(),
  // subagent
  childThreadId: z.string().nullish(),
  prompt: z.string().nullish(),
  result: z.string().nullish(),
});
export type T3TurnItem = z.infer<typeof turnItemSchema>;

/** How one turn is doing. */
export const turnSchema = z.object({ id: z.string(), status: z.string() });

export const threadItemSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("snapshot"),
    projection: z.object({
      visibleTurnItems: z.array(z.object({ item: turnItemSchema })),
      runs: z.array(turnSchema).default([]),
    }),
  }),
  z.object({ kind: z.literal("event"), event: z.object({ type: z.string(), payload: z.unknown() }) }),
]);

/** Where T3 has a picture ready for a while. */
export const assetSchema = z.object({ relativeUrl: z.string() });

/** What a waiting thread wants to know. */
export const openQuestionsSchema = z.object({
  runtimeRequests: z.array(z.object({ id: z.string(), kind: z.string(), status: z.string() })),
  turnItems: z.array(turnItemSchema),
});

/** The turns of a thread and what goes with them. */
export const threadHistorySchema = z.object({
  runs: z.array(z.object({ id: z.string(), ordinal: z.number(), status: z.string(), startedAt: time.nullish(), completedAt: time.nullish() })),
  runtimeRequests: z.array(z.object({ createdAt: time, resolvedAt: time.nullish(), status: z.string() })),
  plans: z.array(
    z.object({ runId: z.string().nullish(), kind: z.string(), status: z.string(), steps: z.array(z.object({ status: z.string() })).nullish() }),
  ),
});
export type ThreadHistory = z.infer<typeof threadHistorySchema>;

/** The last hundred items or so. */
export const recentItemsSchema = z.object({ turnItems: z.array(turnItemSchema) });

/** News from a side chat: what is in it, and how its turn is doing if this says so. */
export const sideChatItemSchema = threadItemSchema.transform((news) => {
  if (news.kind === "snapshot") {
    const { visibleTurnItems, runs } = news.projection;
    return { items: visibleTurnItems.map(({ item }) => item), turn: runs.at(-1)?.status ?? null };
  }
  const { type, payload } = news.event;
  const item = type === "turn-item.updated" ? turnItemSchema.safeParse(payload) : null;
  const run = type === "run.updated" ? turnSchema.safeParse(payload) : null;
  return { items: item?.success ? [item.data] : [], turn: run?.success ? run.data.status : null };
});

const modelSchema = z.object({
  slug: z.string(),
  name: z.string(),
  isDefault: z.boolean().nullish(),
  capabilities: z
    .object({
      optionDescriptors: z
        .array(
          z.object({
            id: z.string(),
            type: z.string(),
            options: z.array(z.object({ id: z.string(), label: z.string() })).nullish(),
          }),
        )
        .nullish(),
    })
    .nullish(),
});
export type T3Model = z.infer<typeof modelSchema>;

const providerSchema = z.object({
  instanceId: z.string(),
  displayName: z.string().nullish(),
  enabled: z.boolean(),
  installed: z.boolean(),
  status: z.string(),
  models: z.array(modelSchema),
});
export type T3Provider = z.infer<typeof providerSchema>;

const settingsSchema = z.object({
  defaultModelSelection: modelSelectionSchema.nullish(),
  /** How much an agent may do without asking. */
  defaultRuntimeMode: z.string(),
  newWorktreesStartFromOrigin: z.boolean(),
});

const configSchema = z.object({
  providers: z.array(providerSchema),
  settings: settingsSchema.extend({ projectSettingsOverrides: z.record(z.string(), settingsSchema.partial()) }),
});
export type T3Config = z.infer<typeof configSchema>;

export const configItemSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("snapshot"), config: configSchema }),
  z.object({ type: z.literal("providerStatuses"), payload: configSchema.pick({ providers: true }) }),
  z.object({ type: z.literal("settingsUpdated"), payload: configSchema.pick({ settings: true }) }),
]);
export type ConfigItem = z.infer<typeof configItemSchema>;

export const branchesSchema = z.object({ refs: z.array(z.object({ name: z.string(), isDefault: z.boolean(), current: z.boolean() })) });

export const launchedSchema = z.object({ threadId: z.string() });

/** What the office sends to `orchestration.dispatchCommand`. T3 ignores a commandId it has seen. */
export type ThreadCommand = { commandId: string } & (
  | { type: "thread.settle" | "thread.archive"; threadId: string }
  | { type: "thread.unsettle"; threadId: string; reason: "user" }
  | { type: "runtime-request.respond"; threadId: string; requestId: string; answers: Record<string, string>; createdBy: "user"; creationSource: "web" }
  | {
      type: "thread.fork";
      sourceThreadId: string;
      /** The office picks the id of the new one. */
      targetThreadId: string;
      /** The end of its last turn. T3 also passes on what happened since. */
      sourcePoint: { type: "latest_stable" };
      sideChat: true;
      title: string;
      createdBy: "user";
      creationSource: "web";
    }
  | {
      type: "message.dispatch";
      threadId: string;
      messageId: string;
      text: string;
      attachments: [];
      dispatchMode: { type: "start_immediately" };
      /** Into the turn that is going on, if there is one. Without this T3 holds it back until you press a button there. */
      deliveryIntent: "steer";
      createdBy: "user";
      creationSource: "web";
    }
);

/** What the office sends to `orchestration.launchThread`. */
export interface LaunchOrder {
  commandId: string;
  creationSource: "web";
  projectId: string;
  title: string;
  generateTitle: boolean;
  modelSelection: ModelSelection;
  runtimeMode: string;
  interactionMode: "default";
  workspaceStrategy: { type: "root" } | { type: "worktree"; baseRef: string; branch?: string; startFromOrigin: boolean };
  initialMessage: { text: string; attachments: [] };
}

/** What T3 answers at /api/voice/status. */
export const voiceStatusSchema = z.discriminatedUnion("supported", [
  z.object({ supported: z.literal(false), reason: z.string() }),
  z.object({ supported: z.literal(true), state: z.string() }),
]);

/** What T3 says over /ws/voice while it writes down what you say. */
export const voiceMessageSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("ready") }),
  /** It has had a piece of sound. The text is all of it so far, or null when nothing changed. */
  z.object({ type: z.literal("update"), text: z.object({ committed: z.string(), tentative: z.string() }).nullable() }),
  z.object({ type: z.literal("finished"), text: z.string() }),
  z.object({ type: z.literal("error"), message: z.string() }),
]);

/** Effect RPC envelopes, as the socket carries them. */
export const envelopeSchema = z.discriminatedUnion("_tag", [
  z.object({ _tag: z.literal("Chunk"), requestId: z.string(), values: z.array(z.unknown()) }),
  z.object({
    _tag: z.literal("Exit"),
    requestId: z.string(),
    exit: z.discriminatedUnion("_tag", [
      z.object({ _tag: z.literal("Success"), value: z.unknown() }),
      z.object({ _tag: z.literal("Failure"), cause: z.unknown() }),
    ]),
  }),
  z.object({ _tag: z.literal("Ping") }),
]);
