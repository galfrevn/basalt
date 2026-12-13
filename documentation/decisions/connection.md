# Connection

## Status

Accepted.

## Context

The engine assumed the site was always reachable and the session always valid. A dropped network
turned every fetch into a failure the reader never saw: the feed sat still, the spinner at the
bottom never resolved, refreshing did nothing and a like sent into the dark was reverted with a
notice as if the site had refused it. A session the site ended was worse. The hidden window landed
on the sign in page, the engine read that as a reader who had never signed in, wiped every cached
feed and left an empty window, so quitting with an expired cookie cost the reader everything they
had already loaded.

Nothing in the snapshot said whether the site was reachable, when the feed on screen had been
saved, or how many notifications were waiting.

## Decision

- `Connection` (online, offline, reconnecting) lives in `basalt-model` and in the snapshot. The
  hook binds the window's own `online` and `offline` events and reports each one through a
  synthetic address, and a watched request that rejects reports offline too. Any page the site
  answers proves the network came back. `retry_connection` moves offline to reconnecting, asks the
  hidden window to load again, and a thread gives up back to offline after eight seconds.
- The site reports what it knows through one typed channel. `Site::signal` replaces the viewer
  hook with `Signal::{Viewer, Connection, Unread}`, so the three synthetic addresses the hook
  delivers to share one entry point and `basalt-contract` stays the only crate that knows their
  spelling.
- `Session::Expired` is a steady sign in page under a session that was working (resuming, signed
  in, or already expired). It keeps every cached feed and the surface, so the reader keeps reading
  what was saved; only a different viewer handle, or signing out, forgets a feed. The placement of
  the hidden window for an expired session is the same as for a working one: hidden.
- While the site is unreachable or the session has ended, the engine refuses to refresh, to load
  more and to send a wish, and the hidden window is not asked to navigate. A wish already running
  when the site goes away is queued again instead of failed, so an outage never loses it.
- `Delivery` gained `Waiting`, and `Outgoing` became a tagged enum of a reply and an action, so a
  like, repost or bookmark that cannot leave yet is named on its own post. The ledger keeps the
  optimistic change; the interface shows a chip until the wish is sent.
- The snapshot carries `saved_at`, the moment a feed was stored, persisted in `home.json` behind
  `#[serde(default)]` so older files still load, and `unread_notifications`, which the badge
  response of the site sets and opening notifications clears.
- The rules are in Rust. The two new screens, `ui/src/shell/offline.tsx` and
  `ui/src/shell/expired.tsx`, read the snapshot and send one intent each: retry the connection, or
  sign in again on the site's own page. The app never sees the password.

## Consequences

An outage is now a readable state instead of a stall: the title bar carries a pill, the reading
panel a notice with the time the feed was saved, the actions dim, and a wish made during the outage
is kept and sent when the site returns. An ended session keeps the reader's feed and asks once,
with a way to stay and read.

The reconnect patience of eight seconds is a guess: the only way to tell whether it is too short on
a slow network is the native app with a real session.

The unread count depends on the field the site's badge response uses for notifications. No fixture
records that response, so the name is read from the shape of the response and a missing field
simply yields no signal: the count then stays at zero and the rail shows no dot. The engine never
polls for it, so until the menu bar slice asks for the badge on a timer, the count only moves when
the site's own page happens to ask for it.
