# Several accounts on one Mac

## Status

Accepted.

## Context

The core was a singleton. One `Engine` held one `State`, one hidden site window
and one storage folder, the app managed that engine, and every command, the
bridge and the assistant reached it through `State<Arc<Core>>`. Reading as a
second account meant signing out of the first one and losing its cache,
history and reading position.

Two sessions of the same site can only coexist if their cookies do. Tauri 2.13
gives a webview a browsing profile named by sixteen bytes
(`WebviewBuilder::profile_identifier`, a `WKWebsiteDataStore` on macOS 14 and
later), and `AppHandle::remove_profile` deletes one. That is the whole
mechanism: nothing else about the site changes, and each account still signs in
on the site's own page, so the app never sees a password.

Two shapes were open. Either an account identifier travels through every call,
from the interface down to each engine method, or the engines sit behind a
registry that knows which one is active and commands keep their current shape.

## Decision

Keep one `Engine` per account behind an `Accounts` registry in the app's
composition root.

- `crates/engine` owns a `Roster`: the persisted list of accounts, which one is
  active, and where each one's files live. It is plain file logic, so it is
  tested on temporary folders.
- `app/src/accounts.rs` owns an engine per account, lazily. A command asks the
  registry for the active engine. The interface never names an account except
  in the three commands that are about accounts themselves.
- A captured response routes by the window that handed it over, not by the
  active account, so a page belonging to one account can never land in
  another's state. That is the one place where routing by "active" would be
  wrong.
- Only the active engine publishes snapshots, and it restarts its revision
  above every other engine's when it becomes active, so the interface never
  applies one account's changes to another's snapshot.
- The roster reaches the interface inside the snapshot, as
  `accounts: Vec<AccountSummary>`. The interface renders it and decides
  nothing.

Storage is split in two. Appearance, layout, plugins and the assistant stay in
`preferences.json` beside the roster, because a theme belongs to the reader and
not to an account. What belongs to one account lives in
`accounts/<identifier>/`: its home cache, history, day counters, filter tally
and a `personal.json` with hidden posts, muted accounts, filter rules, digest
rules and reading positions. Opening a folder that holds the old single-account
layout moves those files into the first account's folder and carves the earlier
`preferences.json` in two.

An account nobody is reading still shows how many notifications it has. The
rules for that live in `crates/engine/src/poll.rs`: never while the connection
is lost, never while the window is hidden, not before the app has settled, and
at most once every five minutes. When one is due, the registry opens or reloads
that account's hidden window; the page then reports its own badge count through
the hook, exactly as the active account's page does.

Control and a digit already focuses a column, so switching uses control, shift
and a digit. On a keyboard where shift and a digit types a symbol, the
keyboard layer now reads the digit the key carries.

## Consequences

- Commands did not change shape, so the diff stayed in the composition root.
  The cost is that "the active account" is implicit: anything that must not
  follow the active account has to say so, as the capture command does.
- Each account that has been opened holds a webview of the site in memory,
  several hundred megabytes each. The poll opens an inactive account's window
  rather than keeping every account's window open from launch, and nothing is
  opened until the app has settled.
- Signing out of the only account leaves a fresh empty one in its place, so the
  app always has exactly one active account and the reader lands on the sign-in
  screen.
- The bridge, the MCP server and the assistant answer for the active account.
  Reaching another account from outside the app would need an account argument
  in their protocols; nothing asks for that yet.
