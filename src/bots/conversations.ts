import type { NewThreadComposerProps, NewThreadRequest, PluginSidebarThread } from "@get-bb/plugin-sdk/app";
import type { BotMetadata, BotProject, LaunchPreset, ProjectOwner } from "./contract";

const WORKING_INDICATORS = new Set([
  "runtime",
  "workflow",
  "background-agent",
  "background-command",
  "plan-mode",
  "goal",
  "working-draft",
]);

export function isBotThreadWorking(thread: PluginSidebarThread): boolean {
  return (
    WORKING_INDICATORS.has(thread.indicator) ||
    Object.values(thread.activity).some((count) => count > 0)
  );
}

/** Live work, a raised hand, or queued input: never completed, and it unfolds its bot. */
export function isBotThreadBusy(thread: PluginSidebarThread): boolean {
  return (
    isBotThreadWorking(thread) ||
    thread.hasPendingInteraction ||
    thread.indicator === "waiting-for-input" ||
    thread.queuedWork !== "none"
  );
}

/**
 * Ownership is explicit (or inherited from the nearest bound ancestor), stopping at detached threads.
 * Matches `bots-sidebar`'s exact ownership semantics so deduplication never drifts.
 */
export function conversationOwners(
  threads: readonly PluginSidebarThread[],
  bindings: readonly { threadId: string; botId: string }[],
  detached: ReadonlySet<string> = new Set(),
): Map<string, string> {
  const direct = new Map(bindings.map(({ threadId, botId }) => [threadId, botId]));
  const byId = new Map(threads.map((thread) => [thread.id, thread]));
  const owners = new Map<string, string>();
  for (const thread of threads) {
    let id: string | null = thread.id;
    const visited = new Set<string>();
    while (id && !visited.has(id)) {
      visited.add(id);
      const owner = direct.get(id);
      if (owner) {
        owners.set(thread.id, owner);
        break;
      }
      if (detached.has(id)) break;
      const current = byId.get(id);
      id = current?.parentThreadId ?? current?.sourceThreadId ?? null;
    }
  }
  return owners;
}

export function orderConversations<T extends { id: string; createdAt: number }>(
  threads: readonly T[],
  order: readonly string[] = [],
): T[] {
  const ranks = new Map(order.map((id, index) => [id, index]));
  return [...threads].sort(
    (a, b) =>
      (ranks.get(a.id) ?? Infinity) - (ranks.get(b.id) ?? Infinity) ||
      b.createdAt - a.createdAt ||
      a.id.localeCompare(b.id),
  );
}

interface CompletionThread {
  id: string;
  parentThreadId: string | null;
  latestAttentionAt: number;
  busy: boolean;
}

function isCompleted(completedAt: number | undefined, thread: Pick<CompletionThread, "latestAttentionAt" | "busy">): boolean {
  return completedAt != null && !thread.busy && thread.latestAttentionAt <= completedAt;
}

export function splitCompletedConversations(
  threads: readonly PluginSidebarThread[],
  completions: ReadonlyMap<string, number>,
  activeThreadId: string | null,
) {
  const byId = new Map(threads.map((thread) => [thread.id, thread]));
  const children = new Map<string, PluginSidebarThread[]>();
  for (const thread of threads) {
    if (!thread.parentThreadId || !byId.has(thread.parentThreadId)) continue;
    const list = children.get(thread.parentThreadId) ?? [];
    list.push(thread);
    children.set(thread.parentThreadId, list);
  }

  const busyMap = new Map(threads.map((t) => [t.id, isBotThreadBusy(t)]));
  const completed = new Set(
    threads
      .filter((t) => isCompleted(completions.get(t.id), { latestAttentionAt: t.latestAttentionAt, busy: busyMap.get(t.id) ?? false }))
      .map((t) => t.id),
  );

  const visible = new Map<string, boolean>();
  const visit = (thread: PluginSidebarThread, path: Set<string>): boolean => {
    const cached = visible.get(thread.id);
    if (cached !== undefined) return cached;
    if (path.has(thread.id)) return true;
    path.add(thread.id);
    let shown = thread.id === activeThreadId || !completed.has(thread.id);
    for (const child of children.get(thread.id) ?? []) {
      if (visit(child, path)) shown = true;
    }
    path.delete(thread.id);
    visible.set(thread.id, shown);
    return shown;
  };
  for (const thread of threads) visit(thread, new Set());

  const hidden = new Set(threads.filter((t) => !visible.get(t.id)).map((t) => t.id));
  const hiddenCount = [...hidden].filter((id) => {
    const parent = byId.get(id)?.parentThreadId;
    return !parent || !hidden.has(parent);
  }).length;

  return {
    shown: threads.filter((t) => !hidden.has(t.id)),
    hidden,
    completed,
    hiddenCount,
  };
}

export function orderedBotConversationTree(
  threads: readonly PluginSidebarThread[],
  order: readonly string[] = [],
  activeThreadId: string | null = null,
) {
  const rows = threads.filter((thread) => !thread.isArchived && !thread.isHidden);
  const byId = new Map(rows.map((thread) => [thread.id, thread]));
  const childrenByParent = new Map<string, PluginSidebarThread[]>();
  const roots: PluginSidebarThread[] = [];
  for (const thread of rows) {
    if (thread.parentThreadId && byId.has(thread.parentThreadId)) {
      const children = childrenByParent.get(thread.parentThreadId) ?? [];
      children.push(thread);
      childrenByParent.set(thread.parentThreadId, children);
    } else {
      roots.push(thread);
    }
  }

  const activePath = new Set<string>();
  let active = activeThreadId ? byId.get(activeThreadId) : undefined;
  while (active && !activePath.has(active.id)) {
    activePath.add(active.id);
    active = active.parentThreadId ? byId.get(active.parentThreadId) : undefined;
  }

  return {
    roots: orderConversations(roots, order),
    activePath,
    childrenByParent: new Map(
      [...childrenByParent].map(([id, children]) => [id, orderConversations(children, order)]),
    ),
  };
}

export function worktreeLaunchHostId(
  bot: BotMetadata,
  origin?: PluginSidebarThread | null,
  main?: PluginSidebarThread | null,
): string {
  return origin?.host?.id ?? main?.host?.id ?? bot.hostId;
}

export function worktreeLaunchEnvironment(
  hostId: string,
): Extract<NewThreadRequest["environment"], { type: "host" }> {
  return {
    type: "host",
    hostId,
    workspace: { type: "managed-worktree", baseBranch: { kind: "default" } },
  };
}

export function projectLaunchEnvironment(
  hostId: string,
): Extract<NewThreadRequest["environment"], { type: "host" }> {
  return {
    type: "host",
    hostId,
    workspace: { type: "unmanaged", path: null },
  };
}

export function isPersonalOrLegacyHome(
  projectId: string,
  bot: BotMetadata,
  personalProjectId: string | null,
): boolean {
  return projectId === personalProjectId || projectId === bot.legacyHomeProjectId;
}

export function availableWorkProjects(
  projects: readonly BotProject[],
  bot: BotMetadata,
  personalProjectId: string | null,
): BotProject[] {
  const linked = new Set(bot.linkedProjectIds);
  const work = projects.filter((project) => !isPersonalOrLegacyHome(project.id, bot, personalProjectId));
  return [
    ...work.filter((project) => linked.has(project.id)),
    ...work.filter((project) => !linked.has(project.id)),
  ];
}

export function allowsConversationProject(
  projectId: string,
  bot: BotMetadata,
  personalProjectId: string | null,
  projects: readonly BotProject[],
): boolean {
  if (projectId === personalProjectId) return true;
  if (isPersonalOrLegacyHome(projectId, bot, personalProjectId)) return false;
  return bot.linkedProjectIds.includes(projectId) || projects.some((project) => project.id === projectId);
}

export function conversationLaunchProjectId(
  workProjects: ReadonlyArray<{ id: string }>,
  origin?: PluginSidebarThread | null,
  preferredMain?: PluginSidebarThread | null,
): string | null {
  for (const context of [origin, preferredMain]) {
    if (context && workProjects.some((project) => project.id === context.projectId)) return context.projectId;
  }
  return workProjects[0]?.id ?? null;
}

export function ownedConversationProjectId({
  bot,
  projects,
  owners,
  personalProjectId,
  main,
}: {
  bot: Pick<BotMetadata, "id" | "linkedProjectIds" | "legacyHomeProjectId">;
  projects: ReadonlyArray<{ id: string }>;
  owners: readonly ProjectOwner[];
  personalProjectId: string | null;
  main?: Pick<PluginSidebarThread, "projectId"> | null;
}): string | null {
  const available = new Set(
    projects
      .filter((project) => project.id !== personalProjectId && project.id !== bot.legacyHomeProjectId)
      .map((project) => project.id),
  );
  const owned = new Set(
    owners
      .filter((owner) => owner.botId === bot.id && available.has(owner.projectId))
      .map((owner) => owner.projectId),
  );
  if (main && owned.has(main.projectId)) return main.projectId;
  return (
    bot.linkedProjectIds.find((id) => owned.has(id)) ??
    projects.find((project) => owned.has(project.id))?.id ??
    null
  );
}

export function conversationDraftKey(input: {
  botId: string;
  kind: "bot" | "project" | "worktree" | "fork";
  makeMain: boolean;
  projectId: string;
  environment: NewThreadRequest["environment"];
}): string {
  const scope = input.makeMain ? "main" : input.kind;
  const environment =
    input.environment.type === "reuse"
      ? input.environment.environmentId
      : input.kind === "worktree" && input.environment.type === "host"
        ? `worktree:${input.environment.hostId ?? "unspecified"}`
        : "new";
  return `bots:${input.botId}:${scope}:${input.projectId}:${environment}`;
}

export function launchComposerSeeds(
  preset: LaunchPreset | null | undefined,
): Partial<NewThreadComposerProps> {
  if (!preset) return {};
  const execution = preset.execution;
  return {
    ...(preset.initialPrompt ? { initialPrompt: preset.initialPrompt } : {}),
    ...(execution
      ? {
          defaultProviderId: execution.providerId,
          defaultModel: execution.model,
          defaultReasoningLevel: execution.reasoningLevel,
          ...(execution.serviceTier === undefined ? {} : { defaultServiceTier: execution.serviceTier }),
          ...(execution.permissionMode === null ? {} : { defaultPermissionMode: execution.permissionMode }),
        }
      : {}),
  };
}
