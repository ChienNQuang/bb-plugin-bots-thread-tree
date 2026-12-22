import { useCallback, useEffect, useRef, useState } from "react";
import {
  useRealtime,
  useRealtimeConnectionState,
  useRpc,
  type PluginSidebarThread,
} from "@get-bb/plugin-sdk/app";
import type { rpcContract } from "../../server";
import type {
  BotHost,
  BotMetadata,
  BotProject,
  BotSection,
  BotsListResult,
  ProjectOwner,
} from "./contract";

const POLL_MS = 15_000;

export interface BotDataState {
  available: boolean;
  bots: BotMetadata[];
  hosts: BotHost[];
  sections: BotSection[];
  projects: BotProject[];
  threadBindings: Array<{ threadId: string; botId: string }>;
  warnings: string[];
  personalProjectId: string | null;
  projectOwners: ProjectOwner[];
  completions: ReadonlyMap<string, number>;
  detachedThreadIds: ReadonlySet<string>;
  loaded: boolean;
  refresh: () => Promise<BotsListResult | undefined>;
}

export function useBotData(
  threads: readonly PluginSidebarThread[],
  activeThreadId: string | null,
): BotDataState {
  const rpc = useRpc<typeof rpcContract>();
  const [available, setAvailable] = useState(false);
  const [bots, setBots] = useState<BotMetadata[]>([]);
  const [hosts, setHosts] = useState<BotHost[]>([]);
  const [sections, setSections] = useState<BotSection[]>([]);
  const [projects, setProjects] = useState<BotProject[]>([]);
  const [threadBindings, setThreadBindings] = useState<Array<{ threadId: string; botId: string }>>([]);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [personalProjectId, setPersonalProjectId] = useState<string | null>(null);
  const [projectOwners, setProjectOwners] = useState<ProjectOwner[]>([]);
  const [completions, setCompletions] = useState<ReadonlyMap<string, number>>(() => new Map());
  const [detachedThreadIds, setDetachedThreadIds] = useState<ReadonlySet<string>>(() => new Set());
  const [loaded, setLoaded] = useState(false);
  const refreshSeq = useRef(0);
  const connectionState = useRealtimeConnectionState();
  const previousConnection = useRef(connectionState);

  const refresh = useCallback(() => {
    const seq = ++refreshSeq.current;
    return rpc.call("bots_list", null).then(
      (result) => {
        if (seq !== refreshSeq.current) return result;
        setAvailable(result.available);
        setBots(result.bots);
        setHosts(result.hosts);
        setSections(result.sections);
        setProjects(result.projects);
        setThreadBindings(result.threadBindings);
        setWarnings(result.warnings);
        setPersonalProjectId(result.personalProjectId || null);
        setProjectOwners(result.projectOwners ?? []);
        setCompletions(
          new Map((result.completions ?? []).map(({ threadId, completedAt }) => [threadId, completedAt])),
        );
        setDetachedThreadIds(new Set(result.detachedThreadIds ?? []));
        setLoaded(true);
        return result;
      },
      () => {
        if (seq !== refreshSeq.current) return undefined;
        setAvailable(false);
        setBots([]);
        setThreadBindings([]);
        setLoaded(true);
        return undefined;
      },
    );
  }, [rpc]);

  useEffect(() => {
    void refresh();
    return () => {
      refreshSeq.current++;
    };
  }, [refresh]);

  useEffect(() => {
    if (connectionState === "connected" && previousConnection.current !== "connected") {
      void refresh();
    }
    previousConnection.current = connectionState;
  }, [connectionState, refresh]);

  useRealtime("bots-changed", refresh);

  // Refresh when threads are created/removed or active thread switches, so external
  // assignments (e.g. thread header bot picker or `bb bots` CLI) sync promptly.
  const threadIdsKey = threads.map((t) => t.id).sort().join(",");
  const previousThreadIdsKey = useRef(threadIdsKey);
  useEffect(() => {
    if (previousThreadIdsKey.current === threadIdsKey) return;
    previousThreadIdsKey.current = threadIdsKey;
    void refresh();
  }, [threadIdsKey, refresh]);

  const previousActive = useRef(activeThreadId);
  useEffect(() => {
    if (previousActive.current === activeThreadId) return;
    previousActive.current = activeThreadId;
    void refresh();
  }, [activeThreadId, refresh]);

  useEffect(() => {
    const onFocus = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onFocus);
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, POLL_MS);
    return () => {
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onFocus);
      window.clearInterval(interval);
    };
  }, [refresh]);

  return {
    available,
    bots,
    hosts,
    sections,
    projects,
    threadBindings,
    warnings,
    personalProjectId,
    projectOwners,
    completions,
    detachedThreadIds,
    loaded,
    refresh,
  };
}
