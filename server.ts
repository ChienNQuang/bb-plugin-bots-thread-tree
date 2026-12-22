// bb-plugin-bots-thread-tree backend: composes `bots-sidebar` and `thread-tree`
// via cross-plugin RPC without modifying or duplicating either upstream plugin.
import {
  defineRpcContract,
  experimental_BbHttpError,
  type BbPluginApi,
} from "@get-bb/plugin-sdk";
import { z } from "zod";
import {
  botEditFields,
  botMetadataSchema,
  botsListOutputSchema,
  launchPresetSchema,
  newThreadRequestSchema,
  stateHashesSchema,
  upstreamBotsListSchema,
  workflowRunSchema,
} from "./src/bots/contract";
import { subagentSchema } from "./src/subagents";
import { automationSummarySchema } from "./src/automations";
import { githubFolderViewSchema, githubSettingsPatchSchema } from "./src/githubFolder";
import { REVIEW_SETTINGS, sectionPatchSchema, SETTINGS } from "./src/settings";
import { threadPullRequestSchema } from "./src/threadPullRequests";
import { MAX_THREADS_PER_CALL } from "./src/orchestrations";
import { threadSignalsSchema } from "./src/threadSignals";
import { encodeReviewModel, REVIEW_REASONING_DEFAULT } from "./src/pullRequestActions";
import { reviewPickerValueSchema } from "./src/agentReview";

const BOTS_PLUGIN_ID = "bots-sidebar";
const THREAD_TREE_PLUGIN_ID = "thread-tree";
const BOTS_CHANGED = "bots-changed";
const SIGNAL_REFRESH_MS = 2_000;
const BOTS_EVENT_DEBOUNCE_MS = 250;

const id = z.string().min(1);
const signalTag = (threadId: string) => `signals:${threadId}`;
const pullRequestUrlSchema = z
  .string()
  .max(400)
  .regex(/^https:\/\/(?:www\.)?github\.com\/[\w.-]+\/[\w.-]+\/pull\/[1-9]\d*$/i);

export const rpcContract = defineRpcContract({
  // --- Bots bridge RPCs (delegated to `bots-sidebar`) ---
  bots_list: {
    input: z.null(),
    output: botsListOutputSchema,
  },
  bot_prepare: {
    input: z.object({ botId: id }).strict(),
    output: botMetadataSchema,
  },
  bot_create: {
    input: z.object({ ...botEditFields, hostId: id, launchPreset: launchPresetSchema.nullable().optional() }).strict(),
    output: botMetadataSchema,
  },
  bot_update: {
    input: z
      .object({
        ...botEditFields,
        hostId: id.optional(),
        launchPreset: launchPresetSchema.nullable().optional(),
        botId: id,
        expectedUpdatedAt: z.number(),
        expectedStateHashes: stateHashesSchema,
      })
      .strict(),
    output: botMetadataSchema,
  },
  visibility_set: {
    input: z.object({ botId: id, hiddenUntilActivity: z.boolean() }).strict(),
    output: botMetadataSchema,
  },
  conversation_create: {
    input: z.object({ botId: id, request: newThreadRequestSchema, makeMain: z.boolean().optional() }).strict(),
    output: z.object({ threadId: id }).strict(),
  },
  conversation_fork: {
    input: z.object({ botId: id, sourceThreadId: id, request: newThreadRequestSchema }).strict(),
    output: z.object({ threadId: id }).strict(),
  },
  conversation_assign: {
    input: z.object({ botId: id, threadId: id, placeFirst: z.boolean().optional() }).strict(),
    output: z.object({ ok: z.literal(true) }).strict(),
  },
  conversation_set_bot: {
    input: z.object({ threadId: id, botId: id.nullable() }).strict(),
    output: z.object({ ok: z.literal(true), threadIds: z.array(id) }).strict(),
  },
  conversation_complete: {
    input: z.object({ threadId: id, completed: z.boolean() }).strict(),
    output: z.object({ ok: z.literal(true), threadIds: z.array(id) }).strict(),
  },
  conversation_nest: {
    input: z.object({ threadId: id, parentThreadId: id }).strict(),
    output: z.object({ ok: z.literal(true) }).strict(),
  },
  conversation_reorder: {
    input: z.object({ botId: id, threadId: id, targetThreadId: id, position: z.enum(["before", "after"]) }).strict(),
    output: z.object({ ok: z.literal(true) }).strict(),
  },
  main_set: {
    input: z.object({ botId: id, threadId: id }).strict(),
    output: botMetadataSchema,
  },
  workflow_runs: {
    input: z.null(),
    output: z.object({ runs: z.array(workflowRunSchema) }).strict(),
  },

  // --- Thread Tree bridge RPCs (delegated to `thread-tree`) ---
  reviewProjects: {
    input: z.object({ keys: z.array(z.string().min(1).max(200)).min(1).max(200) }),
    output: z.record(z.string(), z.object({ projectId: z.string(), name: z.string() }).nullable()),
  },
  reviewPickerState: {
    input: z.null(),
    output: z.object({
      saved: z.enum(["project-default", "available", "unavailable"]),
      picker: reviewPickerValueSchema.nullable(),
    }),
  },
  setReviewModel: {
    input: z.object({ selection: reviewPickerValueSchema.nullable() }).strict(),
    output: z.object({ ok: z.literal(true) }),
  },
  agentReview: {
    input: z.object({ url: pullRequestUrlSchema, number: z.number().int().positive(), title: z.string().max(400) }).strict(),
    output: z.object({ threadId: z.string(), projectId: z.string() }),
  },
  mergePullRequest: {
    input: z.object({ environmentId: z.string().min(1), url: pullRequestUrlSchema }).strict(),
    output: z.object({ message: z.string() }),
  },
  threadPullRequests: {
    input: z.object({ keys: z.array(z.string().min(1)).min(1).max(200) }),
    output: z.record(z.string(), z.array(threadPullRequestSchema)),
  },
  projectFolders: {
    input: z.null(),
    output: z.object({ projectIds: z.array(z.string()), lastActivityAt: z.record(z.string(), z.number()) }),
  },
  threadSignals: {
    input: z.object({ keys: z.array(z.string().min(1)).min(1).max(200) }),
    output: z.record(z.string(), threadSignalsSchema.nullable()),
    keyTags: (key: string) => [signalTag(key)],
  },
  automations: {
    input: z.null(),
    output: z.object({
      available: z.boolean(),
      automations: z.array(automationSummarySchema),
    }),
  },
  automationAction: {
    input: z.object({
      projectId: z.string().trim().min(1),
      automationId: z.string().trim().min(1),
      action: z.enum(["run", "pause", "resume"]),
    }),
    output: z.object({ ok: z.literal(true) }),
  },
  githubFolder: {
    input: z.object({ refresh: z.boolean() }),
    output: z.object({ view: githubFolderViewSchema.nullable(), failed: z.literal(true).optional() }),
  },
  githubFolderUpdate: {
    input: githubSettingsPatchSchema,
    output: z.object({ ok: z.literal(true) }),
  },
  githubFolderPrefetch: {
    input: z.object({ url: z.string().min(1).max(400) }).strict(),
    output: z.object({ ok: z.literal(true) }),
  },
  githubFolderSnooze: {
    input: z.object({ key: z.string().min(1).max(400), snoozed: z.boolean() }).strict(),
    output: z.object({ ok: z.literal(true) }),
  },
  undoArchive: {
    input: z.null(),
    output: z.object({
      restored: z.array(z.object({ threadId: z.string(), title: z.string() })),
      failed: z.array(z.object({ threadId: z.string(), title: z.string(), error: z.string() })),
    }),
  },
  archiveScope: {
    input: z.object({ threadIds: z.array(z.string().min(1)).min(1).max(MAX_THREADS_PER_CALL) }).strict(),
    output: z.object({ scopes: z.record(z.string(), z.array(z.string())), dirty: z.array(z.string()) }),
  },
  archiveClaim: {
    input: z.object({ threadIds: z.array(z.string().min(1)).min(1) }).strict(),
    output: z.object({ claimId: z.string() }),
  },
  archiveRelease: {
    input: z.object({ claimId: z.string().min(1) }).strict(),
    output: z.object({ ok: z.literal(true) }),
  },
  setSections: {
    input: sectionPatchSchema,
    output: z.object({ ok: z.literal(true) }),
  },
  subagents: {
    input: z.object({
      threadIds: z.array(z.string().trim().min(1)).max(MAX_THREADS_PER_CALL),
    }),
    output: z.object({
      threads: z.array(
        z.object({
          threadId: z.string(),
          total: z.number(),
          subagents: z.array(subagentSchema),
        }),
      ),
    }),
  },
});

function isPluginUnavailable(error: unknown): boolean {
  if (error instanceof experimental_BbHttpError) {
    return (
      error.code === "plugin_not_found" ||
      error.code === "plugin_not_running" ||
      error.status === 404 ||
      error.status === 503
    );
  }
  const message = error instanceof Error ? error.message : String(error);
  return (
    message.includes("plugin_not_found") ||
    message.includes("plugin_not_running") ||
    message.includes("unknown plugin") ||
    message.includes("not running")
  );
}

const EMPTY_BOTS_LIST = {
  available: false,
  bots: [],
  hosts: [],
  sections: [],
  projects: [],
  threadBindings: [],
  warnings: [],
  personalProjectId: "",
  projectOwners: [],
  completions: [],
  detachedThreadIds: [],
} satisfies z.infer<typeof botsListOutputSchema>;

export default async function plugin(bb: BbPluginApi) {
  const settings = bb.settings.define({ ...SETTINGS, ...REVIEW_SETTINGS });
  type RpcInput = Parameters<typeof bb.sdk.plugins.callRpc>[0]["input"];

  const callBots = <T,>(method: string, input: RpcInput, outputSchema: z.ZodType<T>) =>
    bb.sdk.plugins.callRpc({ pluginId: BOTS_PLUGIN_ID, method, input, outputSchema });

  const callThreadTree = <T,>(method: string, input: RpcInput, outputSchema: z.ZodType<T>) =>
    bb.sdk.plugins.callRpc({ pluginId: THREAD_TREE_PLUGIN_ID, method, input, outputSchema });

  const publishBotsChanged = () => bb.realtime.publish(BOTS_CHANGED, { updatedAt: Date.now() });

  let botsNotifyTimer: ReturnType<typeof setTimeout> | null = null;
  const scheduleBotsChanged = () => {
    if (botsNotifyTimer) return;
    botsNotifyTimer = setTimeout(() => {
      botsNotifyTimer = null;
      publishBotsChanged();
    }, BOTS_EVENT_DEBOUNCE_MS);
  };

  for (const event of ["thread.created", "thread.archived", "thread.unarchived", "thread.deleted"] as const) {
    bb.events.on(event, () => scheduleBotsChanged());
  }

  // Track threads whose signals were requested so we invalidate our keyed query cache when events arrive.
  const trackedSignals = new Set<string>();
  const signalRefresh = new Map<string, ReturnType<typeof setTimeout>>();
  const refreshSignals = (threadId: string) => {
    if (!trackedSignals.has(threadId) || signalRefresh.has(threadId)) return;
    signalRefresh.set(
      threadId,
      setTimeout(() => {
        signalRefresh.delete(threadId);
        bb.rpc.experimental_invalidate([signalTag(threadId)]);
      }, SIGNAL_REFRESH_MS),
    );
  };
  for (const event of ["experimental_thread.events", "thread.active", "thread.idle", "thread.failed"] as const) {
    bb.events.on(event, ({ thread }) => refreshSignals(thread.id));
  }
  bb.events.on("thread.deleted", ({ thread }) => {
    trackedSignals.delete(thread.id);
    const timer = signalRefresh.get(thread.id);
    if (timer) {
      clearTimeout(timer);
      signalRefresh.delete(thread.id);
    }
  });

  const okSchema = z.object({ ok: z.literal(true) });
  const okThreadsSchema = z.object({ ok: z.literal(true), threadIds: z.array(id) });

  bb.rpc.register(rpcContract, {
    // --- Bots bridge handlers ---
    bots_list: async () => {
      try {
        const result = await callBots("bots_list", null, upstreamBotsListSchema);
        return { available: true, ...result };
      } catch (error) {
        if (!isPluginUnavailable(error)) {
          bb.log.warn(`bots-sidebar bots_list failed: ${error instanceof Error ? error.message : String(error)}`);
        }
        return EMPTY_BOTS_LIST;
      }
    },
    bot_prepare: (input) => callBots("bot_prepare", input, botMetadataSchema),
    bot_create: async (input) => {
      const created = await callBots("bot_create", input, botMetadataSchema);
      publishBotsChanged();
      return created;
    },
    bot_update: async (input) => {
      const updated = await callBots("bot_update", input, botMetadataSchema);
      publishBotsChanged();
      return updated;
    },
    visibility_set: async (input) => {
      const updated = await callBots("visibility_set", input, botMetadataSchema);
      publishBotsChanged();
      return updated;
    },
    conversation_create: async (input) => {
      const created = await callBots("conversation_create", input as unknown as RpcInput, z.object({ threadId: id }));
      publishBotsChanged();
      return created;
    },
    conversation_fork: async (input) => {
      const created = await callBots("conversation_fork", input as unknown as RpcInput, z.object({ threadId: id }));
      publishBotsChanged();
      return created;
    },
    conversation_assign: async (input) => {
      const result = await callBots("conversation_assign", input, okSchema);
      publishBotsChanged();
      return result;
    },
    conversation_set_bot: async (input) => {
      const result = await callBots("conversation_set_bot", input, okThreadsSchema);
      publishBotsChanged();
      return result;
    },
    conversation_complete: async (input) => {
      const result = await callBots("conversation_complete", input, okThreadsSchema);
      publishBotsChanged();
      return result;
    },
    conversation_nest: async (input) => {
      const result = await callBots("conversation_nest", input, okSchema);
      publishBotsChanged();
      return result;
    },
    conversation_reorder: async (input) => {
      const result = await callBots("conversation_reorder", input, okSchema);
      publishBotsChanged();
      return result;
    },
    main_set: async (input) => {
      const updated = await callBots("main_set", input, botMetadataSchema);
      publishBotsChanged();
      return updated;
    },
    workflow_runs: async () => {
      try {
        return await callBots("workflow_runs", null, z.object({ runs: z.array(workflowRunSchema) }));
      } catch (error) {
        if (!isPluginUnavailable(error)) {
          bb.log.warn(`bots-sidebar workflow_runs failed: ${error instanceof Error ? error.message : String(error)}`);
        }
        return { runs: [] };
      }
    },

    // --- Thread Tree bridge handlers ---
    reviewProjects: async (input) => {
      try {
        return await callThreadTree("reviewProjects", input, rpcContract.reviewProjects.output);
      } catch (error) {
        if (!isPluginUnavailable(error)) bb.log.warn(`thread-tree reviewProjects failed: ${String(error)}`);
        return Object.fromEntries(input.keys.map((k) => [k, null]));
      }
    },
    reviewPickerState: async () => {
      try {
        return await callThreadTree("reviewPickerState", null, rpcContract.reviewPickerState.output);
      } catch (error) {
        if (!isPluginUnavailable(error)) bb.log.warn(`thread-tree reviewPickerState failed: ${String(error)}`);
        return { saved: "project-default" as const, picker: null };
      }
    },
    setReviewModel: async ({ selection }) => {
      await settings.experimental_set(
        selection
          ? {
              reviewModel: encodeReviewModel(selection),
              reviewReasoningLevel: selection.reasoningLevel || REVIEW_REASONING_DEFAULT,
            }
          : { reviewModel: null, reviewReasoningLevel: null },
      );
      await callThreadTree("setReviewModel", { selection }, okSchema).catch((error) => {
        if (!isPluginUnavailable(error)) bb.log.warn(`thread-tree setReviewModel failed: ${String(error)}`);
      });
      return { ok: true as const };
    },
    agentReview: (input) => callThreadTree("agentReview", input, rpcContract.agentReview.output),
    mergePullRequest: (input) => callThreadTree("mergePullRequest", input, rpcContract.mergePullRequest.output),
    threadPullRequests: async (input) => {
      try {
        return await callThreadTree("threadPullRequests", input, rpcContract.threadPullRequests.output);
      } catch (error) {
        if (!isPluginUnavailable(error)) bb.log.warn(`thread-tree threadPullRequests failed: ${String(error)}`);
        return Object.fromEntries(input.keys.map((k) => [k, []]));
      }
    },
    projectFolders: async () => {
      try {
        return await callThreadTree("projectFolders", null, rpcContract.projectFolders.output);
      } catch (error) {
        if (!isPluginUnavailable(error)) bb.log.warn(`thread-tree projectFolders failed: ${String(error)}`);
        return { projectIds: [], lastActivityAt: {} };
      }
    },
    threadSignals: async (input) => {
      for (const key of input.keys) trackedSignals.add(key);
      try {
        return await callThreadTree("threadSignals", input, rpcContract.threadSignals.output);
      } catch (error) {
        if (!isPluginUnavailable(error)) bb.log.warn(`thread-tree threadSignals failed: ${String(error)}`);
        return Object.fromEntries(input.keys.map((k) => [k, null]));
      }
    },
    automations: async () => {
      try {
        return await callThreadTree("automations", null, rpcContract.automations.output);
      } catch (error) {
        if (!isPluginUnavailable(error)) bb.log.warn(`thread-tree automations failed: ${String(error)}`);
        return { available: false, automations: [] };
      }
    },
    automationAction: (input) => callThreadTree("automationAction", input, okSchema),
    githubFolder: async (input) => {
      try {
        return await callThreadTree("githubFolder", input, rpcContract.githubFolder.output);
      } catch (error) {
        if (isPluginUnavailable(error)) return { view: null };
        bb.log.warn(`thread-tree githubFolder failed: ${String(error)}`);
        return { view: null, failed: true as const };
      }
    },
    githubFolderUpdate: (input) => callThreadTree("githubFolderUpdate", input, okSchema),
    githubFolderPrefetch: async (input) => {
      await callThreadTree("githubFolderPrefetch", input, okSchema).catch(() => undefined);
      return { ok: true as const };
    },
    githubFolderSnooze: (input) => callThreadTree("githubFolderSnooze", input, okSchema),
    undoArchive: async () => {
      try {
        return await callThreadTree("undoArchive", null, rpcContract.undoArchive.output);
      } catch (error) {
        if (!isPluginUnavailable(error)) bb.log.warn(`thread-tree undoArchive failed: ${String(error)}`);
        return { restored: [], failed: [] };
      }
    },
    archiveScope: (input) => callThreadTree("archiveScope", input, rpcContract.archiveScope.output),
    archiveClaim: (input) => callThreadTree("archiveClaim", input, rpcContract.archiveClaim.output),
    archiveRelease: (input) => callThreadTree("archiveRelease", input, okSchema),
    setSections: async (patch) => {
      await settings.experimental_set(patch);
      return { ok: true as const };
    },
    subagents: async (input) => {
      try {
        return await callThreadTree("subagents", input, rpcContract.subagents.output);
      } catch (error) {
        if (!isPluginUnavailable(error)) bb.log.warn(`thread-tree subagents failed: ${String(error)}`);
        return { threads: [] };
      }
    },
  });

  bb.log.info("loaded bots-thread-tree bridge");

  return () => {
    if (botsNotifyTimer) {
      clearTimeout(botsNotifyTimer);
      botsNotifyTimer = null;
    }
    for (const timer of signalRefresh.values()) clearTimeout(timer);
    signalRefresh.clear();
    trackedSignals.clear();
  };
}
