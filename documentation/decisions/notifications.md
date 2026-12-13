# Notifications

## Status

Accepted.

## Context

The design tints every notification that arrived since the reader last read the screen, while the
rail carries a count that clears the moment notifications are opened. Two numbers for one idea
would drift apart: the count comes from the badge response, and nothing on a row said whether it
was new.

The notifications response already answers the question. Beside the entries, the timeline carries
an instruction that names the position of the last read notification, and every entry carries the
`sort_index` it is ordered by.

## Decision

- `Notification` gained `is_unread`. `crates/contract` reads the
  `TimelineMarkEntriesUnreadGreaterThanSortIndex` instruction of the notifications timeline and
  marks every entry sorted above it. A page without that instruction has no unread notifications,
  so a response that never carries it tints nothing rather than guessing.
- The rail count and the row tint are the same set counted two ways: the badge response says how
  many sit above the mark, the timeline says which ones. Opening notifications clears the count,
  as the site clears its own badge; the rows keep their tint until the site sends a page with a
  newer mark, so what the reader came to read does not disappear while they read it.
- The tint is `--unread-tint`, the accent at five per cent, so it follows the theme and the chosen
  accent. The row carries "Unread" in its label as well, because a tint alone says nothing aloud.

## Consequences

A notification is unread because the site says so, not because the app counted rows, and the two
places it shows can no longer disagree.

The instruction is read from the shape of the response: no recorded response is in the repository,
so a page that does not carry it simply leaves every row read. Only the native app with a real
session can confirm the site sends it on the All and Mentions tabs.
