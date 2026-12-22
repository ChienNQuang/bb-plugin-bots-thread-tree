import { useCallback, useMemo } from "react";
import { toast } from "sonner";
import {
  experimental_THREAD_ACTION_GROUPS as THREAD_ACTION_GROUPS,
  experimental_useSidebarThreads as useSidebarThreads,
  useRpc,
  useSettings,
  type PluginSidebarThread,
  type PluginThreadActionsInlineItem,
  type PluginThreadListProps,
} from "@get-bb/plugin-sdk/app";
import { ThreadTreeList, type ThreadTreeTopContentContext } from "bb-plugin-thread-tree/ui";
import type { rpcContract } from "../server";
import { BotsSection } from "./bots/BotsSection";
import { conversationOwners } from "./bots/conversations";
import { useBotData } from "./bots/useBotData";

export function BotsThreadTreeList(props: PluginThreadListProps) {
  const { activeThreadId, onNavigate } = props;
  const { threads } = useSidebarThreads();
  const rpc = useRpc<typeof rpcContract>();
  const settingValues = useSettings().values;
  const showBots = typeof settingValues?.showBots === "boolean" ? settingValues.showBots : true;

  const botData = useBotData(threads, activeThreadId ?? null);
  const botsVisible = showBots && botData.available && botData.bots.length > 0;

  const botOwners = useMemo(
    () =>
      botsVisible
        ? conversationOwners(threads, botData.threadBindings, botData.detachedThreadIds)
        : new Map<string, string>(),
    [botsVisible, threads, botData.threadBindings, botData.detachedThreadIds],
  );

  const excludeThreadIds = useMemo(() => new Set(botOwners.keys()), [botOwners]);

  const extraSubagentThreadIds = useMemo(
    () => (botsVisible ? [...botOwners.keys()] : []),
    [botsVisible, botOwners],
  );

  const assignThreadToBot = useCallback(
    (threadId: string, botId: string, botName: string) => {
      void rpc
        .call("conversation_assign", { botId, threadId })
        .then(async () => {
          await botData.refresh();
          toast.success(`Assigned to ${botName}`);
        })
        .catch((error: unknown) => {
          toast.error("Couldn't assign conversation", {
            description: error instanceof Error ? error.message : String(error),
          });
        });
    },
    [botData, rpc],
  );

  const assignableBots = useMemo(
    () => (botsVisible ? botData.bots.slice(0, 6).map((bot) => ({ id: bot.id, name: bot.name })) : []),
    [botsVisible, botData.bots],
  );

  const rowInlineActions = useCallback(
    (thread: Pick<PluginSidebarThread, "id" | "isArchived">): readonly PluginThreadActionsInlineItem[] | undefined => {
      if (assignableBots.length === 0 || thread.isArchived || botOwners.has(thread.id)) return undefined;
      return assignableBots.map((bot) => ({
        key: `bots-thread-tree/assign/${bot.id}`,
        group: THREAD_ACTION_GROUPS.organize,
        action: {
          label: `Assign to ${bot.name}`,
          icon: "Bot",
          run: () => assignThreadToBot(thread.id, bot.id, bot.name),
        },
      }));
    },
    [assignableBots, assignThreadToBot, botOwners],
  );

  const renderTopContent = useCallback(
    (ctx: ThreadTreeTopContentContext) => {
      if (!botsVisible) return null;
      return (
        <>
          <BotsSection
            botData={botData}
            threads={threads}
            owners={botOwners}
            activeThreadId={activeThreadId ?? null}
            isCollapsed={ctx.foldSections || ctx.isCollapsed("bots")}
            onToggleCollapse={() => ctx.toggleCollapsed("bots")}
            subagentsByThread={ctx.subagents}
            showSubagents={ctx.showSubagents}
            isCompactViewport={ctx.isCompactViewport}
            onNavigate={onNavigate}
          />
          <div className="mx-1.5 border-t border-sidebar-border" />
        </>
      );
    },
    [activeThreadId, botData, botOwners, botsVisible, onNavigate, threads],
  );

  return (
    <ThreadTreeList
      {...props}
      topContent={renderTopContent}
      excludeThreadIds={excludeThreadIds}
      extraSubagentThreadIds={extraSubagentThreadIds}
      rowInlineActions={rowInlineActions}
      storagePrefix="bb-plugin-bots-thread-tree:"
      networkIconName="bots-thread-tree/network"
    />
  );
}
