# Mentions from one person

## Status

Accepted.

## Context

The command palette offers, for a person the reader has already seen, "Notifications that mention
@handle". It opened the mentions tab whole, so the item said one thing and did another. The site
serves no such filter: there is one mentions timeline, and whichever page of it the engine holds
is all there is to narrow.

Two shapes were possible. The filter could be hidden state in the engine, set by a command of its
own, or it could ride on the surface the reader opens. Hidden state needs a command, a permission,
a clearing rule for every way out of the screen, and a second value in the snapshot for the title
bar to read.

## Decision

- `Surface::Notifications` carries a `MentionsFilter`, either `Everyone` or `Author { handle }`.
  It travels to the engine through the `open` command the interface already calls, comes back in
  the snapshot, and is what the title bar reads. No new command, and no state that outlives the
  screen: another surface, or the other tab, is another value.
- `crates/engine/src/mentions.rs` holds the rule. On the mentions tab with an author, the feed is
  the entries that person wrote: a post whose author is them, or a notification they are one of
  the people of, matched without regard to case. Everything else about the feed, the slop filter
  included, runs on what is left.
- The cache keeps one slot per page the site serves, so the narrowed view reads the page the tab
  has already loaded and a later page of the same tab lands in the same slot. Loading more
  therefore stays narrowed, and the reader never waits for a page they already have.
- A filter on the all tab is dropped when the surface opens, so the two tabs cannot each hold a
  different idea of one page.
- The title bar names the person as the screen title with "Mentions" as a crumb back to all of
  them, the way a list names itself under "Lists". When nothing loaded was written by that person
  the empty state says so and offers to load more, because the filter can only narrow what the
  engine holds.

## Consequences

- Two columns cannot show the same tab narrowed differently: the slot carries one filter. Showing
  the same page twice is not something the layout offers.
- The filter is a view over loaded entries, so a person's older mentions appear only as more pages
  arrive. The empty state says this with the button it offers instead of pretending the person has
  never mentioned the reader.
