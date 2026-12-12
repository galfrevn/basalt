# Resume the last home

## Status

Accepted.

## Context

On launch the interface showed a spinner until the hidden site page had loaded, the session watch
had settled and the site had answered its first timeline request: seconds on every start. The
reader comes back to the same Home most of the time, and the engine already remembers the reading
position of each tab.

## Decision

- The engine keeps `home.json` in the app data folder: up to forty entries for each Home tab,
  starting ten rows above the reader's saved row, or the first forty when no row is remembered.
  Entries carry their authors, media and quotes, so the file is all the interface needs to draw
  them. The file has a version; a file that does not parse or has another version is ignored.
- The file is written one second after the last change to a Home feed or to the reading position,
  off the threads that receive pages and commands, and again on close and exit. It is written to a
  temporary file renamed into place, and only when its content changed. A tab whose feed left the
  cache keeps what was saved for it.
- At launch the engine reads it before the site webview exists. Each tab with entries becomes a
  feed with the status `cached`, the saved reading position is requested against those entries,
  and the session is `resuming` instead of `starting`. The interface shows the reading frame for
  `resuming` as for `signedIn`, and a Catching up pill floats over Home while its feed is cached.
- `resuming` follows the session watch like `starting`: a steady timeline signs in, the sign in
  page signs out. Signing out forgets every cached feed and drops queued actions. The file is
  deleted when the site shows its sign in page or the reader starts signing in, so another account
  never opens on it; a save that started before is refused. A session the watch gives up on
  because the site never loaded keeps the file for the next launch.
- A Home feed is never replaced while it shows entries. A first page, one that answers no cursor,
  merges into it: entries it does not hold go above, entries it shares are refreshed in place, and
  the feed takes its cursors. The interface keeps the row under the top of the viewport where it
  is and the new posts pill counts what arrived above; at the very top new posts appear, as they
  always did. A pending restore stays valid because its row stays. The feed takes the page's
  cursors because the site page asks for the next page from its own, so loading more after a merge
  may first bring posts already shown, which are dropped.
- Loading more waits for the live page, because a cached feed has no cursors. Like, repost,
  bookmark and reply on cached posts are accepted, shown at once as pending, and carried out by
  the site page once the session is signed in.
- Startup logs carry milliseconds from the start of the process: setup started, engine ready,
  interface created, site attached, and the first post painted, which the interface reports once,
  two frames after a post is in the document. The engine logs the entries resumed and saved with
  their time.

## Consequences

- Home draws its posts as soon as the interface has loaded, without waiting for the site. In a
  release benchmark, creating the engine with two full tabs (73 kB) and taking its first snapshot
  took 0.43 ms at the median, against 0.015 ms with nothing to resume.
- Posts from the last visit show for a moment even when the session has expired; the sign in page
  then replaces them. Offline, the cached Home stays until the watch gives up after fifteen seconds,
  as a starting session always did, and comes back on the next launch.
- A tab switch or the return after an action no longer swaps the feed under the reader; Home feeds
  grow by what arrives above instead.
- The file holds post text and handles from the reader's own timeline in the app data folder, next
  to the site's own storage. Logs never include them.
