# New posts notice

## Status

Accepted.

## Context

The hidden site delivers newer posts for a Home tab as a page that answers the top cursor, and
the engine prepends it. Moving what the reader is looking at would lose their place, but the newer
posts must not be lost either.

## Decision

- The engine keeps the hidden site page at the top while Home is the current surface and the
  window is visible, so the site polls for newer posts on its own, and scrolls it back up two
  seconds after a load-more page leaves it at the bottom.
- The reader's position does not move on prepend, even at the very top: the virtualized feed
  anchors the row under the viewport top and moves the scroll position by the height of the new
  rows.
- The count of unseen posts lives in the interface host, not in the model, because it is about
  what the reader saw. The feed reports the first visible entry and whether the reader is at the
  top; the host counts the entries above that arrived since the feed last reported showing the
  top, and keeps one position for each surface, so a tab switch does not hide posts. A snapshot
  alone never marks posts as seen, because the feed moves the reader off the top only after it
  lays the new rows out.
- A floating pill shows the count and up to three authors. Clicking it, or pressing `.` through a
  plugin command, scrolls to the top, smoothly unless the reader asked for less motion, and
  clears the count.

## Consequences

- New posts never move the reader; the pill announces their count and the divider marks the newest
  post the reader had seen.
- The count is interface state, so a front end that is not this one would rebuild it.
