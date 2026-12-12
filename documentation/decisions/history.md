# History

## Status

Accepted.

## Context

Readers want to return to a post, profile, search or article they opened earlier, even after
restarting or when the site no longer shows it nearby. Basalt has no database and no server, the
history must stay on the reader's computer, and keeping it must not slow startup, scrolling or
switching.

## Decision

- The engine keeps history in `history.json` in the app data folder, next to the preferences. The
  file holds `{ "version": 1, "visits": [...] }`, newest first. A file that cannot be read, or that
  carries another version, is ignored and replaced by the next write; a missing file is an empty
  history.
- At most 500 visits are kept. Each visit is keyed by what it reopens: a post's identifier, a
  profile's lowercase handle or a search's trimmed lowercase query. Opening it again moves it to
  the top with the new time instead of adding a second row. A post read as an article stays an
  article when it is later opened as a post.
- A visit stores what a row needs offline: the post as the model has it, with text cut to 1,000
  characters and a quote's own quote dropped, the author of a profile, or the search text. A post
  that is not cached yet is recorded when its page arrives, and a profile when its header does.
- The file is read on the first visit or when History opens, never at startup. Writes wait one
  second after the last change, go to `history.partial`, are synced and then renamed over the
  file. Each change raises a revision, and a write marks only the revision it serialized as saved,
  so a visit added while writing is saved next. Clearing writes at once. The window close and exit
  handlers flush a pending write.
- Every writer takes the history deadline lock before the state lock. Under the state lock it only
  takes a shared reference to the visit list; encoding and writing happen outside it, and a visit
  recorded meanwhile copies the list instead of waiting. A slow write cannot block the interface,
  and a scheduled write cannot overwrite a newer clear.
- Recording is a rule of the engine. It records nothing while the `isHistoryPaused` preference is
  on or the History plugin is disabled, and pausing drops a visit still waiting for its page.
- History is the local surface `history`. The engine builds its feed from the stored visits each
  snapshot and never asks the hidden page for it, so selection, `j`, `k`, `Enter`, Back and the
  virtualized feed work as on any other screen. The filter text is engine state set by an intent,
  not part of the surface, so typing does not remount the screen. Matching requires every word, in
  any case, in a post's text, its quote, names, handles or the search text.
- Visits are not filtered by the slop rules: history shows what the reader chose to open.
- Days are separated by headers inside the first row of each day. A sticky header would need the
  scroll position of absolutely placed rows on every frame, which the feed never reads.

## Consequences

- History survives signing out, like the other preferences. Clear history removes it.
- A downgraded app that does not know version 1 ignores the file and overwrites it on its next
  visit.
- A post shown in history may have changed or been deleted since; opening it loads the current
  version.
- Visits made in the last second before a crash that skips the exit handlers are lost.
