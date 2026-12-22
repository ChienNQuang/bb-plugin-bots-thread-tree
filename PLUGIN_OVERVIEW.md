# Bots + Thread Tree

Unified BB sidebar that composes **Bots Sidebar** and **Thread Tree** into a single thread list via cross-plugin RPC, leaving both upstream plugins untouched.

## Features

- **BOTS section on top:** shows your `bots-sidebar` roster, activity status, nested bot conversations, and quick new-chat / assign actions.
- **Full Thread Tree below:** preserves project + machine grouping, nested child threads, Needs You, PRs, Automations, and subagent badges.
- **Automatic deduplication:** bot-owned threads appear under their bot instead of cluttering the unowned list below.
- **Graceful fallback:** hides the BOTS section cleanly if `bots-sidebar` is disabled.
