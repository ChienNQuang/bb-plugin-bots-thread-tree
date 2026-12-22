import { definePluginApp } from "@get-bb/plugin-sdk/app";
import { ThreadTreeList } from "./src/ThreadTreeList";
import { hasInboxHandler, openNextInboxItem } from "./src/inbox";
import { NEXT_ITEM_SHORTCUT } from "./src/needsYou";
import { ReviewSettingsSection } from "./src/ReviewSettingsSection";
import "./style.css";

export default definePluginApp((app) => {
  app.slots.experimental_threadList({
    id: "bots-thread-tree",
    title: "Bots + Thread Tree",
    description:
      "Specialist bots from bots-sidebar above the full Thread Tree sidebar (Needs You, Pinned, Projects + Machine, subagents, Pull requests, Automations).",
    component: ThreadTreeList,
  });
  app.slots.settingsSection({
    id: "agent-review",
    title: "Agent review",
    description:
      "The provider, model and reasoning level the Review button on a pull request starts its thread with.",
    component: ReviewSettingsSection,
  });
  app.commands.register({
    id: "needs-you-next",
    title: "Needs you: open the next item",
    defaultShortcut: NEXT_ITEM_SHORTCUT,
    isAvailable: hasInboxHandler,
    run: ({ threadId }) => {
      openNextInboxItem(threadId);
    },
  });
});
