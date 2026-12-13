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
  rows. The feed's top edge is the top of the reading column less whatever the pill reserves, so
  the anchored row keeps its place relative to that edge.
- The count of unseen posts lives in the interface host, not in the model, because it is about
  what the reader saw. The feed reports the first visible entry and whether the reader is at the
  top; the host counts the entries above that arrived since the feed last reported showing the
  top, and keeps one position for each surface, so a tab switch does not hide posts. A snapshot
  alone never marks posts as seen, because the feed moves the reader off the top only after it
  lays the new rows out.
- A floating pill shows the count and up to three authors. Clicking it, or pressing `.` through a
  plugin command, scrolls to the top, smoothly unless the reader asked for less motion, and
  clears the count.
- While the pill shows, it keeps a band of the reading column to itself, as the design draws it:
  the feed's top edge sits under the pill rather than behind it. The row the reader is anchored on
  is therefore the first row below the pill, and the divider that marks it stays readable. Nothing
  else reserves that band, so a column with no pill starts flush with the panel.

## Consequences

- New posts never scroll the reader; the pill announces their count and the divider marks the
  newest post the reader had seen.
- The column settles by the height of the band the moment the pill appears, and takes it back when
  the count clears. That is the only movement, and it is the one the pill explains.
- The count is interface state, so a front end that is not this one would rebuild it.
