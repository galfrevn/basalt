# Arrangements

## Status

Accepted.

## Context

Readers who spend hours a day in Basalt read in different ways. Some want one calm column, some
want to skim a feed and read each post with its replies beside it, like a mail client, and some
want several feeds side by side. Readers who skim also want denser rows.

The hidden page can show one page of the site at a time. Basalt never asks the site for anything
on its own, so a feed that the hidden page is not showing cannot change by itself: it is the copy
the engine cached the last time the page showed it.

## Decision

- `Layout` in the Rust model gains an `arrangement` (`single`, `split` or `columns`) and the
  `columns`, a list of surfaces. Both have serde defaults, so a preferences file written before
  them loads as a single column with home and notifications as the columns.
- The engine cleans the column set whenever it is saved or read: posts, the lists overview,
  history, empty searches and repeated surfaces are dropped, profile handles are lowercased, there are at most
  three columns, and fewer than two are filled from the default columns.
- The interface tells the engine which surfaces are on screen with a `keep` command. The engine
  keeps those slots in its cache even when more recent surfaces would push them out, and adds
  each kept surface other than the live one to the snapshot as a `KeptFeed`: the cached feed,
  filtered by the same rules as the live feed, with the time its last page arrived. Nothing is
  kept in the single column arrangement, so its snapshots do not grow.
- The surface the keyboard acts on is always the one the route shows, and each surface keeps its
  own selection. `j` and `k` move through the live feed or, when the shown surface is not live,
  through its kept copy.
- Reading pane: the feed of the route sits on the left and the post selected in it on the right.
  The pane follows the selection 250 ms after it stops moving, so fast keys render the pane once.
  The pane is the post screen; opening the post (`Enter` or a click) puts it on the route, which
  focuses the pane, and `Escape` takes it off. Because the post's replies only arrive when the
  hidden page opens it, the hidden page follows the pane, and the feed beside it is its cached
  copy. Reaching the end of that feed opens it again before loading more, and the page stays on
  the feed until the selection moves on.
- Columns: each column renders the screen of its surface with its own scroller and virtualized
  feed. The focused column is the route: `ctrl+1` to `ctrl+3`, a click or keyboard focus moves
  the route to that column, which opens it on the hidden page, so it becomes live and refreshes.
  The other columns show their kept copies with a quiet "Updated 3m ago" in their footer; a
  column never shown since the app started says so until it is focused. Switching tabs inside a
  column saves the tab as that column. A post or a profile opened from a column stacks inside
  it, with a back button. The command palette adds the shown screen as a column, replacing the
  last one when there are already three, and removes the focused column.
- `[` and `]` already collapse the sidebar and toggle the context panel, and the plain digits go
  to the destinations, so the columns use `ctrl` with a digit.
- Moving the hidden page between two surfaces that are both on screen, a column to a column or
  the feed to the pane, requests no restore of the reading place: both feeds stayed mounted and
  kept their own scroll. A surface that comes back after a screen covered it, such as a column
  after a post opened from it, returns to its place like any feed.
- Compact density shows each post as one line: avatar, name, the text cut to one line and the
  time. Each line has the fixed height of the `--compact-row` token, which the feed also uses as
  its estimate, so a compact feed needs no scroll correction. `Enter` or `space` expands the
  selected line in place and `Enter` on an expanded post opens it. Beside the reading pane, which
  already shows the whole post, `Enter` and a click move into the pane and only `space` expands.
  Switching density remounts the feed so no height measured in the other density is reused.

## Consequences

- In the reading pane, home does not refresh and shows no new posts notice while the hidden page
  is on a post; coming back to the feed and reaching its end make it live again.
- In columns, only the focused column follows the site; the others are honest snapshots that
  catch up when focused. Each kept feed is sent again with every snapshot, so a snapshot in
  columns carries up to three feeds.
- Rows memoize on their own data and each feed subscribes only to its own selection, so moving
  in one column re-renders no row of another, and the pane re-renders only when the selection
  rests. A feed that moves between the open page and a kept copy keeps the references of its
  entries, so focusing a column or letting the pane follow a post re-renders no row.
- Which surfaces can share the screen with a pane or be a column is decided twice: the engine
  cleans the saved column set, and the interface hides the pane and the column command for a
  post, the lists overview or history, whose rows are visits kept on this computer.
- On macOS `ctrl` with a digit can switch desktops when that system shortcut is turned on; the
  palette reaches the same commands.
