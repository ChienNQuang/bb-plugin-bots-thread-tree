import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import * as ContextMenu from "@radix-ui/react-context-menu";
import { toast } from "sonner";
import {
  ThreadTitle,
  experimental_THREAD_ACTION_GROUPS as THREAD_ACTION_GROUPS,
  experimental_ThreadActionsContextMenu as ThreadActionsContextMenu,
  experimental_ThreadActionsMenu as ThreadActionsMenu,
  experimental_useSidebarThreadSplit as useSidebarThreadSplit,
  useBbNavigate,
  useRpc,
  useSidebarThreadShortcut,
  type BbNavigate,
  type NewThreadRequest,
  type PluginSidebarThread,
  type PluginThreadActionTarget,
  type PluginThreadActionsInlineItem,
} from "@get-bb/plugin-sdk/app";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/utils";
import { usePortalScopeProps } from "@/lib/portal-scope";
import type { rpcContract } from "../../server";
import { Collapse } from "../Collapse";
import { GroupHeader } from "../GroupHeader";
import { openThread } from "../navigation";
import { SubagentBadge } from "../SubagentBadge";
import type { ThreadSubagents } from "../useSubagents";
import type { BotMetadata } from "./contract";
import { BotActivityBadge, BotConversationStatusIcon, BotIcon } from "./BotAvatar";
import { BotConversationDialog, type BotConversationTarget } from "./ConversationDialog";
import {
  allowsConversationProject,
  availableWorkProjects,
  conversationLaunchProjectId,
  isBotThreadBusy,
  isBotThreadWorking,
  orderedBotConversationTree,
  ownedConversationProjectId,
  projectLaunchEnvironment,
  splitCompletedConversations,
  worktreeLaunchEnvironment,
  worktreeLaunchHostId,
} from "./conversations";
import type { BotDataState } from "./useBotData";

const MENU_CONTENT_CLASS =
  "z-50 min-w-44 rounded-lg border border-border bg-popover p-1 text-popover-foreground shadow-md";
const MENU_ITEM_CLASS =
  "flex cursor-default select-none items-center gap-2 rounded-md px-2 py-1.5 text-xs outline-none data-[disabled]:opacity-40 data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground";

function toActionTarget(thread: PluginSidebarThread): PluginThreadActionTarget {
  const environmentId = thread.environment?.id ?? null;
  return {
    id: thread.id,
    projectId: thread.projectId,
    parentThreadId: thread.parentThreadId,
    parentNotifications: thread.parentNotifications,
    archivedAt: thread.archivedAt,
    pinnedAt: thread.pinnedAt,
    sectionId: thread.sectionId,
    isUnread: thread.isUnread,
    isHidden: thread.isHidden,
    status: thread.status,
    environment: environmentId
      ? {
          id: environmentId,
          path: thread.environment?.path ?? null,
          status: "ready",
          hostLifecycle: "active",
        }
      : null,
  };
}

function BotConversationRow({
  thread,
  siblings,
  childrenByParent,
  activePath,
  activeThreadId,
  navigate,
  onNavigate,
  completed,
  onCompletedChange,
  onReorderTop,
  onNewInWorktree,
  onFork,
  onDetach,
  subagentsByThread,
  showSubagents,
  isCompactViewport,
}: {
  thread: PluginSidebarThread;
  siblings: readonly PluginSidebarThread[];
  childrenByParent: ReadonlyMap<string, PluginSidebarThread[]>;
  activePath: ReadonlySet<string>;
  activeThreadId: string | null;
  navigate: BbNavigate;
  onNavigate: () => void;
  completed: ReadonlySet<string>;
  onCompletedChange: (thread: PluginSidebarThread, nextCompleted: boolean) => void;
  onReorderTop: (thread: PluginSidebarThread, firstSiblingId: string) => void;
  onNewInWorktree: (thread: PluginSidebarThread) => void;
  onFork: (thread: PluginSidebarThread) => void;
  onDetach: (thread: PluginSidebarThread) => void;
  subagentsByThread: ReadonlyMap<string, ThreadSubagents>;
  showSubagents: boolean;
  isCompactViewport: boolean;
}) {
  const split = useSidebarThreadSplit(thread.id);
  const shortcut = useSidebarThreadShortcut(thread.id);
  const children = childrenByParent.get(thread.id) ?? [];
  const childCount = children.length;
  const containsActive = activePath.has(thread.id) && activeThreadId !== thread.id;
  const [expanded, setExpanded] = useState(containsActive);
  const childrenId = useId();
  const rowRef = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    if (containsActive) setExpanded(true);
  }, [activeThreadId, containsActive]);

  const isCompleted = completed.has(thread.id);
  const busy = isBotThreadBusy(thread);
  const isActive = activeThreadId === thread.id;
  const target = useMemo(() => toActionTarget(thread), [thread]);
  const title = thread.displayTitle || thread.title || thread.titleFallback || "Untitled conversation";
  const machineName = thread.host?.name;
  const branchName = thread.environment?.branchName;
  const tooltip = [
    title,
    machineName ? `Machine: ${machineName}` : null,
    branchName ? `Branch: ${branchName}` : null,
  ]
    .filter(Boolean)
    .join("\n");

  const inlineActions = useMemo<PluginThreadActionsInlineItem[]>(() => {
    const items: PluginThreadActionsInlineItem[] = [
      {
        key: "bots-thread-tree/complete",
        group: THREAD_ACTION_GROUPS.lifecycle,
        action: {
          label: isCompleted ? "Mark incomplete" : "Mark complete",
          icon: isCompleted ? "RotateCcw" : "Check",
          disabled: !isCompleted && busy,
          run: () => onCompletedChange(thread, !isCompleted),
        },
      },
      {
        key: "bots-thread-tree/worktree",
        group: THREAD_ACTION_GROUPS.lifecycle,
        action: {
          label: "New chat in worktree…",
          icon: "GitBranch",
          run: () => onNewInWorktree(thread),
        },
      },
    ];
    if (thread.environment?.id) {
      items.push({
        key: "bots-thread-tree/fork",
        group: THREAD_ACTION_GROUPS.lifecycle,
        action: {
          label: "Fork in same environment…",
          icon: "GitFork",
          run: () => onFork(thread),
        },
      });
    }
    if (siblings[0] && siblings[0].id !== thread.id) {
      items.push({
        key: "bots-thread-tree/top",
        group: THREAD_ACTION_GROUPS.organize,
        action: {
          label: "Move to top of bot",
          icon: "ArrowUp",
          run: () => onReorderTop(thread, siblings[0]!.id),
        },
      });
    }
    items.push({
      key: "bots-thread-tree/detach",
      group: THREAD_ACTION_GROUPS.organize,
      action: {
        label: "Detach from bot",
        icon: "Unlink",
        run: () => onDetach(thread),
      },
    });
    return items;
  }, [busy, isCompleted, onCompletedChange, onDetach, onFork, onNewInWorktree, onReorderTop, siblings, thread]);

  const threadSubagents = showSubagents ? subagentsByThread.get(thread.id) : undefined;

  return (
    <li>
      <ThreadActionsContextMenu thread={target} inline={inlineActions}>
        <div
          className={cn(
            "btt-conv-row group/botrow flex items-center rounded-md pr-1 text-xs transition-colors",
            isCompactViewport ? "min-h-8" : "min-h-7",
            isActive
              ? "bg-sidebar-accent text-sidebar-accent-foreground"
              : "text-sidebar-foreground/85 hover:bg-sidebar-accent/60 hover:text-sidebar-foreground",
            !expanded && containsActive && "bg-sidebar-accent/45",
          )}
          data-completed={isCompleted || undefined}
          title={tooltip}
        >
          {childCount > 0 ? (
            <button
              type="button"
              className="flex size-4 shrink-0 items-center justify-center rounded text-sidebar-foreground/50 hover:bg-sidebar-accent hover:text-sidebar-foreground"
              aria-label={`${expanded ? "Collapse" : "Expand"} children of ${title}`}
              aria-expanded={expanded}
              aria-controls={childrenId}
              onClick={(event) => {
                event.preventDefault();
                event.stopPropagation();
                setExpanded((current) => !current);
              }}
            >
              <Icon
                name="ChevronRight"
                aria-hidden
                className={cn("size-3 transition-transform", expanded && "rotate-90")}
              />
            </button>
          ) : (
            <span className="size-4 shrink-0" aria-hidden="true" />
          )}

          <a
            ref={rowRef}
            href={thread.href}
            {...split.splitProps}
            data-sidebar-thread-shortcut-target=""
            data-sidebar-thread-id={thread.id}
            aria-keyshortcuts={shortcut?.ariaKeyshortcuts}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "flex min-w-0 flex-1 items-center gap-1.5 py-1 pr-1 outline-none",
              isCompleted && "opacity-60",
            )}
            onClick={(event) => {
              if (event.button !== 0 || event.shiftKey || event.altKey) return;
              event.preventDefault();
              openThread(navigate, thread.id, event.metaKey || event.ctrlKey);
              onNavigate();
            }}
          >
            <BotConversationStatusIcon thread={thread} />
            <span className="min-w-0 flex-1 truncate">
              <ThreadTitle threadId={thread.id} />
            </span>
            {threadSubagents && threadSubagents.total > 0 ? (
              <SubagentBadge thread={thread} data={threadSubagents} />
            ) : null}
            {shortcut ? (
              <kbd className="shrink-0 rounded bg-muted px-1 text-[9px] text-muted-foreground">
                {shortcut.label}
              </kbd>
            ) : null}
          </a>

          <div className="btt-conv-actions flex shrink-0 items-center gap-0.5">
            <button
              type="button"
              disabled={!isCompleted && busy}
              title={isCompleted ? "Mark incomplete" : busy ? "Working conversations cannot be completed" : "Mark complete"}
              aria-label={isCompleted ? `Mark ${title} incomplete` : `Mark ${title} complete`}
              onClick={(event) => {
                event.preventDefault();
                event.stopPropagation();
                onCompletedChange(thread, !isCompleted);
              }}
              className={cn(
                "flex size-5 items-center justify-center rounded-md outline-none hover:bg-sidebar-accent focus-visible:ring-1 focus-visible:ring-sidebar-ring disabled:opacity-30",
                isCompleted ? "text-emerald-500" : "text-sidebar-foreground/55 hover:text-sidebar-foreground",
              )}
            >
              <Icon name="Check" aria-hidden className="size-3" />
            </button>
            <ThreadActionsMenu
              thread={target}
              inline={inlineActions}
              align="start"
              trigger={(props) => (
                <button
                  type="button"
                  aria-label={`More actions for ${title}`}
                  {...props}
                  onClick={(event) => {
                    event.stopPropagation();
                    props.onClick?.(event);
                  }}
                  className="flex size-5 items-center justify-center rounded-md text-sidebar-foreground/55 outline-none hover:bg-sidebar-accent hover:text-sidebar-foreground focus-visible:ring-1 focus-visible:ring-sidebar-ring"
                >
                  <Icon name="MoreHorizontal" fallback="Ellipsis" aria-hidden className="size-3.5" />
                </button>
              )}
            />
          </div>
        </div>
      </ThreadActionsContextMenu>

      {childCount > 0 && expanded ? (
        <ul id={childrenId} className="btt-bot-children mt-0.5 flex flex-col gap-0.5">
          {children.map((child) => (
            <BotConversationRow
              key={child.id}
              thread={child}
              siblings={children}
              childrenByParent={childrenByParent}
              activePath={activePath}
              activeThreadId={activeThreadId}
              navigate={navigate}
              onNavigate={onNavigate}
              completed={completed}
              onCompletedChange={onCompletedChange}
              onReorderTop={onReorderTop}
              onNewInWorktree={onNewInWorktree}
              onFork={onFork}
              onDetach={onDetach}
              subagentsByThread={subagentsByThread}
              showSubagents={showSubagents}
              isCompactViewport={isCompactViewport}
            />
          ))}
        </ul>
      ) : null}
    </li>
  );
}

function BotGroupRow({
  bot,
  threads,
  ownedProjectNames,
  hidden,
  selected,
  expanded,
  activeThreadId,
  completions,
  hasWorkProjects,
  subagentsByThread,
  showSubagents,
  isCompactViewport,
  navigate,
  onNavigate,
  onToggle,
  onOpenBot,
  onNewConversation,
  onNewInProject,
  onNewInWorktree,
  onFork,
  onVisibilityChange,
  onCompletedChange,
  onReorderTop,
  onDetach,
}: {
  bot: BotMetadata;
  threads: readonly PluginSidebarThread[];
  ownedProjectNames: readonly string[];
  hidden: boolean;
  selected: boolean;
  expanded: boolean;
  activeThreadId: string | null;
  completions: ReadonlyMap<string, number>;
  hasWorkProjects: boolean;
  subagentsByThread: ReadonlyMap<string, ThreadSubagents>;
  showSubagents: boolean;
  isCompactViewport: boolean;
  navigate: BbNavigate;
  onNavigate: () => void;
  onToggle: () => void;
  onOpenBot: () => void;
  onNewConversation: () => void;
  onNewInProject: () => void;
  onNewInWorktree: (thread?: PluginSidebarThread) => void;
  onFork: (thread: PluginSidebarThread) => void;
  onVisibilityChange: (hiddenUntilActivity: boolean) => void;
  onCompletedChange: (thread: PluginSidebarThread, completed: boolean) => void;
  onReorderTop: (thread: PluginSidebarThread, firstSiblingId: string) => void;
  onDetach: (thread: PluginSidebarThread) => void;
}) {
  const [showCompleted, setShowCompleted] = useState(false);
  const portalScope = usePortalScopeProps();
  const conversationsId = useId();
  const split = useMemo(
    () => splitCompletedConversations(threads, completions, activeThreadId),
    [threads, completions, activeThreadId],
  );
  const treeThreads = showCompleted ? threads : split.shown;
  const { childrenByParent, activePath, roots } = useMemo(
    () => orderedBotConversationTree(treeThreads, bot.threadOrder, activeThreadId),
    [treeThreads, bot.threadOrder, activeThreadId],
  );
  const shownRoots = useMemo(
    () => (showCompleted ? orderedBotConversationTree(split.shown, bot.threadOrder).roots : roots),
    [showCompleted, split.shown, bot.threadOrder, roots],
  );

  useEffect(() => {
    if (split.hiddenCount === 0) setShowCompleted(false);
  }, [split.hiddenCount]);

  const anyWorking = threads.some((thread) => !thread.isArchived && isBotThreadWorking(thread));
  const subtitle = [bot.role, ownedProjectNames.join(", ")].filter(Boolean).join(" · ");
  const subtitleTitle = [
    bot.role,
    ownedProjectNames.length > 0 ? `Owned projects: ${ownedProjectNames.join(", ")}` : "",
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="flex flex-col">
      <ContextMenu.Root>
        <ContextMenu.Trigger asChild>
          <div
            className={cn(
              "btt-bot-row group/bot relative flex items-center gap-1 rounded-md px-1.5 transition-colors",
              isCompactViewport ? "min-h-10" : "min-h-9",
              selected
                ? "bg-sidebar-accent/70 text-sidebar-accent-foreground"
                : "text-sidebar-foreground hover:bg-sidebar-accent/55",
              hidden && "opacity-55",
            )}
          >
            <button
              type="button"
              className="flex min-w-0 flex-1 items-center gap-2 py-1 text-left outline-none"
              onClick={(event) => {
                if (event.detail < 2) onOpenBot();
              }}
              onDoubleClick={(event) => {
                event.preventDefault();
                onToggle();
              }}
            >
              <span className="relative flex size-7 shrink-0 items-center justify-center">
                <BotIcon
                  avatar={bot.avatar}
                  size={24}
                  working={anyWorking}
                  selected={selected}
                />
                <BotActivityBadge threads={threads} mainThreadId={shownRoots[0]?.id ?? null} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-xs font-medium leading-4 text-sidebar-foreground">
                  {bot.name}
                </span>
                {subtitle ? (
                  <span
                    className="block truncate text-[10px] leading-3.5 text-sidebar-foreground/55"
                    title={subtitleTitle}
                  >
                    {subtitle}
                  </span>
                ) : null}
              </span>
            </button>

            <button
              type="button"
              title={`New chat with ${bot.name}`}
              aria-label={`New chat with ${bot.name}`}
              onClick={(event) => {
                event.preventDefault();
                event.stopPropagation();
                onNewConversation();
              }}
              className="btt-bot-new-btn flex size-5 shrink-0 items-center justify-center rounded-md text-sidebar-foreground/60 outline-none hover:bg-sidebar-accent hover:text-sidebar-foreground focus-visible:ring-1 focus-visible:ring-sidebar-ring"
            >
              <Icon name="Plus" aria-hidden className="size-3.5" />
            </button>

            <button
              type="button"
              aria-label={`${expanded ? "Collapse" : "Expand"} conversations for ${bot.name}`}
              aria-expanded={expanded}
              aria-controls={conversationsId}
              onClick={(event) => {
                event.preventDefault();
                event.stopPropagation();
                onToggle();
              }}
              className="flex h-5 shrink-0 items-center gap-0.5 rounded-md px-1 text-[10px] tabular-nums text-sidebar-foreground/50 outline-none hover:bg-sidebar-accent hover:text-sidebar-foreground focus-visible:ring-1 focus-visible:ring-sidebar-ring"
            >
              {shownRoots.length > 0 ? <span>{shownRoots.length}</span> : null}
              <Icon
                name="ChevronRight"
                aria-hidden
                className={cn("size-3 transition-transform", expanded && "rotate-90")}
              />
            </button>
          </div>
        </ContextMenu.Trigger>
        <ContextMenu.Portal>
          <ContextMenu.Content {...portalScope} className={MENU_CONTENT_CLASS}>
            <ContextMenu.Item className={MENU_ITEM_CLASS} onSelect={onNewConversation}>
              <Icon name="Plus" aria-hidden className="size-3.5" />
              New conversation…
            </ContextMenu.Item>
            <ContextMenu.Item
              className={MENU_ITEM_CLASS}
              disabled={!hasWorkProjects}
              onSelect={onNewInProject}
            >
              <Icon name="Folder" aria-hidden className="size-3.5" />
              New in project…
            </ContextMenu.Item>
            <ContextMenu.Item
              className={MENU_ITEM_CLASS}
              disabled={!hasWorkProjects}
              onSelect={() => onNewInWorktree()}
            >
              <Icon name="GitBranch" aria-hidden className="size-3.5" />
              New in worktree…
            </ContextMenu.Item>
            <ContextMenu.Separator className="my-1 h-px bg-border" />
            <ContextMenu.Item className={MENU_ITEM_CLASS} onSelect={onToggle}>
              <Icon name={expanded ? "ChevronDown" : "ChevronRight"} aria-hidden className="size-3.5" />
              {expanded ? "Collapse conversations" : "Expand conversations"}
            </ContextMenu.Item>
            <ContextMenu.Item
              className={MENU_ITEM_CLASS}
              onSelect={() => onVisibilityChange(!hidden)}
            >
              <Icon name={hidden ? "Eye" : "EyeOff"} aria-hidden className="size-3.5" />
              {hidden ? "Show in sidebar" : "Hide until activity"}
            </ContextMenu.Item>
          </ContextMenu.Content>
        </ContextMenu.Portal>
      </ContextMenu.Root>

      <Collapse open={expanded}>
        <div
          id={conversationsId}
          role="group"
          aria-label={`Conversations for ${bot.name}`}
          className="ml-3 mt-0.5 flex flex-col gap-0.5 border-l border-sidebar-border/70 pl-1.5"
        >
          {roots.length > 0 ? (
            <ul className="flex flex-col gap-0.5">
              {roots.map((thread) => (
                <BotConversationRow
                  key={thread.id}
                  thread={thread}
                  siblings={roots}
                  childrenByParent={childrenByParent}
                  activePath={activePath}
                  activeThreadId={activeThreadId}
                  navigate={navigate}
                  onNavigate={onNavigate}
                  completed={split.completed}
                  onCompletedChange={onCompletedChange}
                  onReorderTop={onReorderTop}
                  onNewInWorktree={(source) => onNewInWorktree(source)}
                  onFork={onFork}
                  onDetach={onDetach}
                  subagentsByThread={subagentsByThread}
                  showSubagents={showSubagents}
                  isCompactViewport={isCompactViewport}
                />
              ))}
            </ul>
          ) : (
            <button
              type="button"
              onClick={onNewConversation}
              className="flex h-6 items-center gap-1.5 rounded-md px-2 text-[11px] text-sidebar-foreground/45 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground"
            >
              <Icon name="Plus" aria-hidden className="size-3" />
              Start a conversation
            </button>
          )}
          {split.hiddenCount > 0 ? (
            <button
              type="button"
              aria-pressed={showCompleted}
              onClick={() => setShowCompleted((current) => !current)}
              className="ml-4 self-start rounded px-1.5 py-0.5 text-[10px] text-sidebar-foreground/50 hover:bg-sidebar-accent hover:text-sidebar-foreground"
            >
              {showCompleted ? `Hide ${split.hiddenCount} completed` : `${split.hiddenCount} completed`}
            </button>
          ) : null}
        </div>
      </Collapse>
    </div>
  );
}

export function BotsSection({
  botData,
  threads,
  owners,
  activeThreadId,
  isCollapsed,
  onToggleCollapse,
  subagentsByThread,
  showSubagents,
  isCompactViewport,
  onNavigate,
}: {
  botData: BotDataState;
  threads: readonly PluginSidebarThread[];
  owners: ReadonlyMap<string, string>;
  activeThreadId: string | null;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  subagentsByThread: ReadonlyMap<string, ThreadSubagents>;
  showSubagents: boolean;
  isCompactViewport: boolean;
  onNavigate: () => void;
}) {
  const rpc = useRpc<typeof rpcContract>();
  const navigate = useBbNavigate();
  const [expandedBots, setExpandedBots] = useState<Set<string>>(() => new Set());
  const [showHidden, setShowHidden] = useState(false);
  const [conversation, setConversation] = useState<BotConversationTarget | null>(null);
  const preparing = useRef(false);
  const wakeups = useRef(new Set<string>());

  const threadsByBot = useMemo(() => {
    const result = new Map<string, PluginSidebarThread[]>();
    for (const thread of threads) {
      if (thread.isArchived || thread.isHidden) continue;
      const botId = owners.get(thread.id);
      if (!botId) continue;
      const group = result.get(botId) ?? [];
      group.push(thread);
      result.set(botId, group);
    }
    return result;
  }, [threads, owners]);

  const activeOwner = activeThreadId ? owners.get(activeThreadId) : undefined;
  useEffect(() => {
    if (activeOwner) {
      setExpandedBots((current) => (current.has(activeOwner) ? current : new Set([...current, activeOwner])));
    }
  }, [activeThreadId, activeOwner]);

  const busyBotsKey = useMemo(
    () =>
      [...threadsByBot]
        .filter(([, list]) => list.some((thread) => isBotThreadBusy(thread)))
        .map(([id]) => id)
        .sort()
        .join(" "),
    [threadsByBot],
  );
  const previousBusyBots = useRef(new Set<string>());
  useEffect(() => {
    const next = new Set(busyBotsKey ? busyBotsKey.split(" ") : []);
    const started = [...next].filter((id) => !previousBusyBots.current.has(id));
    previousBusyBots.current = next;
    if (started.length > 0) {
      setExpandedBots((current) =>
        started.every((id) => current.has(id)) ? current : new Set([...current, ...started]),
      );
    }
  }, [busyBotsKey]);

  const lastActivityByBot = useMemo(
    () =>
      new Map(
        [...threadsByBot].map(([id, list]) => [
          id,
          list.reduce((latest, thread) => Math.max(latest, thread.updatedAt, thread.latestAttentionAt), 0),
        ]),
      ),
    [threadsByBot],
  );

  // Wake bots hidden until activity if a conversation had new activity after hiddenAt.
  useEffect(() => {
    for (const bot of botData.bots) {
      if (!bot.hiddenUntilActivity) {
        wakeups.current.delete(bot.id);
        continue;
      }
      if (bot.hiddenAt === null || wakeups.current.has(bot.id)) continue;
      if ((lastActivityByBot.get(bot.id) ?? 0) <= bot.hiddenAt) continue;
      wakeups.current.add(bot.id);
      void rpc
        .call("visibility_set", { botId: bot.id, hiddenUntilActivity: false })
        .then(() => botData.refresh())
        .catch(() => {
          wakeups.current.delete(bot.id);
        });
    }
  }, [botData, lastActivityByBot, rpc]);

  const firstConversation = useCallback(
    (bot: BotMetadata) => {
      const list = threadsByBot.get(bot.id) ?? [];
      return orderedBotConversationTree(
        splitCompletedConversations(list, botData.completions, null).shown,
        bot.threadOrder,
      ).roots[0];
    },
    [threadsByBot, botData.completions],
  );

  const openBotConversation = useCallback(
    async (bot: BotMetadata) => {
      if (preparing.current) return;
      preparing.current = true;
      try {
        let prepared = await rpc.call("bot_prepare", { botId: bot.id });
        const snapshot = await botData.refresh();
        const current = snapshot?.bots.find((entry) => entry.id === bot.id);
        if (current && current.updatedAt >= prepared.updatedAt) prepared = current;
        const personalId = snapshot?.personalProjectId || botData.personalProjectId;
        const ownedProjectId = ownedConversationProjectId({
          bot: prepared,
          projects: snapshot?.projects ?? botData.projects,
          owners: snapshot?.projectOwners ?? botData.projectOwners,
          personalProjectId: personalId,
          main: firstConversation(prepared),
        });
        if (!prepared.stateReady) {
          throw new Error("The bot's private state could not be prepared. Try again.");
        }
        if (ownedProjectId) {
          const worktree = prepared.launchPreset?.workspace === "worktree";
          setConversation({
            bot: prepared,
            kind: worktree ? "worktree" : "project",
            projectId: ownedProjectId,
            environment: worktree
              ? worktreeLaunchEnvironment(prepared.hostId)
              : projectLaunchEnvironment(prepared.hostId),
            makeMain: false,
          });
          return;
        }
        if (!personalId) {
          throw new Error("BB's personal project is not available. Refresh and try again.");
        }
        setConversation({
          bot: prepared,
          kind: "bot",
          projectId: personalId,
          environment: { type: "host", hostId: prepared.hostId, workspace: { type: "personal" } },
          makeMain: false,
        });
      } catch (error) {
        toast.error(error instanceof Error ? error.message : String(error));
      } finally {
        preparing.current = false;
      }
    },
    [botData, firstConversation, rpc],
  );

  const openLinkedConversation = useCallback(
    (bot: BotMetadata, kind: "project" | "worktree", origin?: PluginSidebarThread) => {
      const workProjects = availableWorkProjects(botData.projects, bot, botData.personalProjectId);
      const main = firstConversation(bot);
      const preferredMain = main && bot.linkedProjectIds.includes(main.projectId) ? main : undefined;
      const projectId = conversationLaunchProjectId(workProjects, origin, preferredMain);
      if (!projectId) {
        toast.error("No work project is available for this bot.");
        return;
      }
      const hostId = worktreeLaunchHostId(bot, origin, main);
      setConversation({
        bot,
        kind,
        projectId,
        environment: kind === "project" ? projectLaunchEnvironment(hostId) : worktreeLaunchEnvironment(hostId),
        makeMain: false,
      });
    },
    [botData.personalProjectId, botData.projects, firstConversation],
  );

  const openForkConversation = useCallback((bot: BotMetadata, source: PluginSidebarThread) => {
    const environmentId = source.environment?.id;
    if (!environmentId) {
      toast.error("This conversation has no reusable environment.");
      return;
    }
    setConversation({
      bot,
      kind: "fork",
      projectId: source.projectId,
      environment: { type: "reuse", environmentId },
      makeMain: false,
      sourceThreadId: source.id,
    });
  }, []);

  const handleComplete = useCallback(
    (thread: PluginSidebarThread, nextCompleted: boolean) => {
      void rpc
        .call("conversation_complete", { threadId: thread.id, completed: nextCompleted })
        .then(async () => {
          await botData.refresh();
          if (nextCompleted) {
            toast.success("Conversation completed", {
              action: {
                label: "Undo",
                onClick: () => {
                  void rpc
                    .call("conversation_complete", { threadId: thread.id, completed: false })
                    .then(() => botData.refresh())
                    .catch((error) => toast.error(error instanceof Error ? error.message : String(error)));
                },
              },
            });
          }
        })
        .catch((error) => toast.error(error instanceof Error ? error.message : String(error)));
    },
    [botData, rpc],
  );

  const handleReorderTop = useCallback(
    (botId: string, thread: PluginSidebarThread, firstSiblingId: string) => {
      void rpc
        .call("conversation_reorder", {
          botId,
          threadId: thread.id,
          targetThreadId: firstSiblingId,
          position: "before",
        })
        .then(() => botData.refresh())
        .catch((error) => toast.error(error instanceof Error ? error.message : String(error)));
    },
    [botData, rpc],
  );

  const handleDetach = useCallback(
    (thread: PluginSidebarThread) => {
      void rpc
        .call("conversation_set_bot", { threadId: thread.id, botId: null })
        .then(async () => {
          await botData.refresh();
          toast.success("Conversation detached from bot");
        })
        .catch((error) => toast.error(error instanceof Error ? error.message : String(error)));
    },
    [botData, rpc],
  );

  const handleVisibilityChange = useCallback(
    (botId: string, hiddenUntilActivity: boolean) => {
      void rpc
        .call("visibility_set", { botId, hiddenUntilActivity })
        .then(() => botData.refresh())
        .catch((error) => toast.error(error instanceof Error ? error.message : String(error)));
    },
    [botData, rpc],
  );

  // Gracefully hide when bots-sidebar is disabled/unavailable or has 0 bots.
  if (!botData.available || botData.bots.length === 0) return null;

  const hiddenBots = botData.bots.filter(
    (bot) =>
      bot.hiddenUntilActivity &&
      (lastActivityByBot.get(bot.id) ?? 0) <= (bot.hiddenAt ?? Number.MAX_SAFE_INTEGER),
  );
  const hiddenIds = new Set(hiddenBots.map((bot) => bot.id));
  const shownBots = botData.bots.filter((bot) => showHidden || !hiddenIds.has(bot.id));
  const sectionGroups = [
    { id: null as string | null, name: "Main" },
    ...botData.sections.map((section) => ({ id: section.id as string | null, name: section.name })),
  ]
    .map((section) => ({
      ...section,
      bots: shownBots.filter(
        (bot) => (botData.sections.some((entry) => entry.id === bot.sectionId) ? bot.sectionId : null) === section.id,
      ),
    }))
    .filter((section) => section.bots.length > 0);

  return (
    <>
      <section aria-label="Bots" data-bots-section="">
        <GroupHeader
          title="Bots"
          icon={<Icon name="Bot" aria-hidden className="size-3.5" />}
          isCollapsed={isCollapsed}
          count={shownBots.length}
          onToggle={onToggleCollapse}
          extra={
            hiddenBots.length > 0 ? (
              <button
                type="button"
                aria-pressed={showHidden}
                onClick={(event) => {
                  event.stopPropagation();
                  setShowHidden((current) => !current);
                }}
                className="rounded px-1 text-[10px] text-sidebar-foreground/50 hover:bg-sidebar-accent hover:text-sidebar-foreground"
              >
                {showHidden ? "Hide" : `+${hiddenBots.length}`}
              </button>
            ) : undefined
          }
        />
        <Collapse open={!isCollapsed}>
          <div className="mt-0.5 flex flex-col gap-1.5">
            {sectionGroups.map((group) => (
              <div key={group.id ?? "main"} className="flex flex-col gap-0.5">
                {group.id !== null ? (
                  <div className="px-2 pt-0.5 text-[10px] font-semibold uppercase tracking-wider text-sidebar-foreground/45">
                    {group.name}
                  </div>
                ) : null}
                {group.bots.map((bot) => {
                  const botThreads = threadsByBot.get(bot.id) ?? [];
                  const ownedProjectNames = botData.projectOwners
                    .filter((owner) => owner.botId === bot.id)
                    .map(
                      (owner) =>
                        botData.projects.find((project) => project.id === owner.projectId)?.name ??
                        "Project",
                    );
                  return (
                    <BotGroupRow
                      key={bot.id}
                      bot={bot}
                      threads={botThreads}
                      ownedProjectNames={ownedProjectNames}
                      hidden={hiddenIds.has(bot.id)}
                      selected={activeOwner === bot.id}
                      expanded={expandedBots.has(bot.id)}
                      activeThreadId={activeThreadId}
                      completions={botData.completions}
                      hasWorkProjects={
                        availableWorkProjects(botData.projects, bot, botData.personalProjectId).length > 0
                      }
                      subagentsByThread={subagentsByThread}
                      showSubagents={showSubagents}
                      isCompactViewport={isCompactViewport}
                      navigate={navigate}
                      onNavigate={onNavigate}
                      onToggle={() =>
                        setExpandedBots((current) => {
                          const next = new Set(current);
                          if (next.has(bot.id)) next.delete(bot.id);
                          else next.add(bot.id);
                          return next;
                        })
                      }
                      onOpenBot={() => {
                        const first = firstConversation(bot);
                        if (first) {
                          openThread(navigate, first.id, false);
                          onNavigate();
                        } else {
                          void openBotConversation(bot);
                        }
                      }}
                      onNewConversation={() => void openBotConversation(bot)}
                      onNewInProject={() => openLinkedConversation(bot, "project")}
                      onNewInWorktree={(origin) => openLinkedConversation(bot, "worktree", origin)}
                      onFork={(source) => openForkConversation(bot, source)}
                      onVisibilityChange={(hiddenUntilActivity) =>
                        handleVisibilityChange(bot.id, hiddenUntilActivity)
                      }
                      onCompletedChange={handleComplete}
                      onReorderTop={(thread, firstSiblingId) =>
                        handleReorderTop(bot.id, thread, firstSiblingId)
                      }
                      onDetach={handleDetach}
                    />
                  );
                })}
              </div>
            ))}
          </div>
        </Collapse>
      </section>

      {conversation ? (
        <BotConversationDialog
          target={conversation}
          onClose={() => setConversation(null)}
          onCreate={async (request: NewThreadRequest) => {
            const bot = botData.bots.find((entry) => entry.id === conversation.bot.id);
            if (!bot) throw new Error("This bot is no longer available.");
            if (
              !allowsConversationProject(
                request.projectId,
                bot,
                botData.personalProjectId,
                botData.projects,
              )
            ) {
              throw new Error("Choose no project or an available work project.");
            }
            const { threadId } =
              conversation.kind === "fork"
                ? await rpc.call("conversation_fork", {
                    botId: bot.id,
                    sourceThreadId: conversation.sourceThreadId!,
                    request,
                  })
                : await rpc.call("conversation_create", {
                    botId: bot.id,
                    request,
                    makeMain: conversation.makeMain,
                  });
            setConversation(null);
            setExpandedBots((current) => new Set([...current, bot.id]));
            void botData.refresh();
            navigate.toThread(threadId);
            onNavigate();
          }}
        />
      ) : null}
    </>
  );
}
