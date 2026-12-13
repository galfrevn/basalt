# Architecture

## Status

Accepted.

## Context

Basalt shows a social timeline in its own interface. It has no API key and no server: the site runs in a webview on the user's computer, with the user's session, and its own scripts make every request. Basalt reads the responses.

Three things change at different speeds: the site's response format changes often, the rules about what a post is and what gets filtered change sometimes, and the interface changes all the time. Plugins must extend the interface without touching the core.

## Decision

- `crates/model` holds the stable types (`Post`, `Entry`, `Feed`, `Snapshot` and the rest) and the `Site` trait. It depends on nothing inside the workspace.
- `crates/contract` implements `Site`. It is the only crate that knows the site: its addresses, the script that hooks its responses and the format of those responses.
- `crates/engine` is generic over `Site`. It owns the site webview, the session state, the feed and the filter. It never names a site.
- `app/` is the composition root. It builds the window, owns an `Engine<Contract>` per account behind the `Accounts` registry, exposes the commands and forwards the active account's updates to the interface, as recorded in `accounts.md`.
- The engine sends the interface an `Update` with only what changed since the snapshot it last published, at most once per frame, as recorded in `updates.md`. The interface sends intents back as commands: `snapshot`, which returns the whole published snapshot and its revision, `sign_in`, `cancel_sign_in`, `open`, `load_more`, `act`, `browse`, `set_theme`, `set_layout`, `set_words`, `record_article`, `filter_history`, `clear_history` and `set_history_paused`.
- The site webview is a child of the main window. While signed in it sits outside the window's visible bounds, so it keeps rendering and loading; to sign in it covers the content area.
- Only the `capture` command is reachable from the site's origin. It carries data, and data never triggers an action, and it is answered by the engine of the window that sent it.
- `sdk/` is the TypeScript surface for plugins: the generated model types, `definePlugin` and the `Context` a plugin receives. `plugins/` holds the built-in plugins, written with the same SDK any third party would use.

## Consequences

- When the site changes its format, only `crates/contract` and its fixtures change.
- A second site would be a second `Site` implementation, with no change to the engine or the interface.
- A plugin can add commands, shortcuts, themes and filter words, but it cannot decide what a post is or skip the core filter.
