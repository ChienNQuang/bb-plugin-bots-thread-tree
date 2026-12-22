# bb-plugin-bots-thread-tree

A composable BB sidebar plugin that combines [`bots-sidebar`](https://github.com/tobi/bb-bots-sidebar) and [`thread-tree`](https://github.com/ChienNQuang/bb-plugin-thread-tree) into one `experimental_threadList` without modifying either upstream plugin.

## How it works

- Keep both `bots-sidebar` and `thread-tree` installed and running.
- `server.ts` bridges to both plugins via `bb.sdk.plugins.callRpc` (`bots-sidebar` keeps owning `SOUL.md`, `MEMORY.md`, `bb bots` CLI, and the thread-header bot picker; `thread-tree` keeps owning its backend RPCs).
- `app.tsx` renders:
  1. **BOTS section** on top (avatars, roles, activity badges, collapsible conversation trees per bot, quick `+` new chat, complete/detach, and `Assign to <Bot>` in thread menus). Automatically hides if `bots-sidebar` is unavailable or has no bots.
  2. **Full Thread Tree** below (Needs You, PRs, Automations, Pinned, Projects + Machine grouping, nested child threads, subagent badges), deduplicating bot-owned threads from the generic unowned list.

## Install & activate

```bash
bb plugin install https://github.com/ChienNQuang/bb-plugin-bots-thread-tree.git --yes
bb settings ui set sidebar.threadListProvider bots-thread-tree/bots-thread-tree
```

Rollback to `thread-tree` anytime:

```bash
bb settings ui set sidebar.threadListProvider thread-tree/thread-tree
```
