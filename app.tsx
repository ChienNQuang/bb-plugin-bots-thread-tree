import { definePluginApp } from "@get-bb/plugin-sdk/app";
import {
  hasInboxHandler,
  NEXT_ITEM_SHORTCUT,
  openNextInboxItem,
  ReviewSettingsSection,
} from "bb-plugin-thread-tree/ui";
import { BotsThreadTreeList } from "./src/BotsThreadTreeList";
import "./style.css";

const INLINE_THREAD_MENTION_CSS = `
:root .prompt-mention-pill[data-tt-mention] {
  padding-inline: 5px;
  border-radius: 5px;
}
:root .prompt-mention-pill[data-tt-mention]:not(.prompt-mention-pill--selected):not(:focus-visible) {
  border: 1px solid color-mix(in oklab, var(--tt-ink) 32%, var(--border));
  background: color-mix(in oklab, var(--tt-ink) 8%, transparent);
}
:root .prompt-mention-pill[data-tt-mention]:is(a, [role="link"]):hover:not(.prompt-mention-pill--selected):not(:focus-visible) {
  border-color: color-mix(in oklab, var(--tt-ink) 55%, var(--border));
  background: color-mix(in oklab, var(--tt-ink) 14%, transparent);
}
:root .prompt-mention-pill[data-tt-mention]:is(a, [role="link"]):hover,
:root .prompt-mention-pill[data-tt-mention]:is(a, [role="link"]):hover > .truncate {
  text-decoration: none;
}
`;

export default definePluginApp((app) => {
  app.contentScripts.register({
    id: "inline-thread-mention-border",
    mount() {
      const style = document.createElement("style");
      style.setAttribute("data-bb-plugin", "bots-thread-tree");
      style.textContent = INLINE_THREAD_MENTION_CSS;
      document.head.append(style);
      return () => {
        style.remove();
      };
    },
  });
  app.slots.experimental_threadList({
    id: "bots-thread-tree",
    title: "Bots + Thread Tree",
    description:
      "Specialist bots from bots-sidebar above the full Thread Tree sidebar (Needs You, Pinned, Projects + Machine, subagents, Pull requests, Automations).",
    component: BotsThreadTreeList,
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
