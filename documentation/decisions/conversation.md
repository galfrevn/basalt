# Conversation tree

## Status

Accepted.

## Context

An open post shows its ancestors, the post and every reply the page has loaded. The site sends
replies as flat modules, and each reply knows only the post it answers. Read in that order, a long
conversation loses who answers whom, and the reader has no way to set a branch aside.

## Decision

- The engine builds a reply tree for the open post on every snapshot, from each reply's parent
  link, after the filters run. The contract no longer draws thread lines; it only reads replies.
- A reply whose parent is missing or filtered hangs under the focal post. A cycle of replies is
  cut at its earliest reply, so every reply still shows once.
- Siblings keep the site's order, except that the focal author's own replies come first.
- A reply that is the only answer to its parent stays at the parent's level and is joined by the
  avatar connector, so a chain of single replies reads as one column. A reply with siblings is
  indented one level and drawn with a rail and an elbow. Past four levels, a reply with several
  answers stops there and offers Continue this thread, which opens it as its own post.
- Each row carries its rails, its parent, a stable ordinal in the full tree, how many replies sit
  under it, whether it is folded and whether more replies exist than are loaded. The interface
  only draws these fields, so it stays a flat virtualized list.
- Folding lives in the engine, per open post, keyed by post identifier. A folded branch leaves the
  feed, so `j` and `k` skip it, and opening it keeps any branch folded inside it. Ordinals ignore
  folding, so folding changes no other row and only the folded row redraws.
- The header shows the reply under the top of the screen as Reply N of M and how long after the
  post it came, fed by the feed's anchor through a small store, so scrolling redraws only that
  label and its progress bar.
- The Conversation plugin owns the keys and is on by default. When it is off, the engine keeps the
  site's order and joins only a reply directly under its parent.

## Consequences

- A conversation keeps its shape as pages load, and a long side discussion can be folded away
  without losing the reader's place, because the virtualizer anchors the row under the top.
- The reader's own reply appears after the author's replies rather than directly under the post.
- Loading more replies changes the size of the set that every row announces, so rows redraw once
  per page, as they did before.
