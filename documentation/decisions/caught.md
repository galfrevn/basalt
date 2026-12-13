# Caught up

## Status

Accepted.

## Context

Home never said where the posts that arrived while the reader was away end. The marker that says
"You left off here" follows the newest post the reader has looked at, so it creeps upward as they
read and disappears once they reach the top. It answers "where was I", not "is there anything left
that is new".

The reader also has no account of their own day. How long they read, how many posts went by, how
many the filters took out and how many they saved are figures the site never reports and that
nothing in the app recorded. Without them, an invitation to stop reading for the day is a bare
suggestion.

## Decision

- `CaughtUp` lives in `basalt-model` and in the snapshot. It carries the tab, the entry where the
  boundary falls, the moment it reaches back to, and the day's four counters. The engine computes
  it from the visit baseline that the digest already keeps, `Preferences.caught_up_at`, read once
  at startup: the boundary is the first home post that was already published when the reader last
  left, and it is published only when at least one newer post sits above it.
- The left-off marker is dropped only when it names the same post as the boundary, which is the
  usual case on a cold start, so the two never stack on one row.
- `day::Counters` keeps one file, `reading.json`, beside the filter counts. It holds the day name,
  the seconds read, the identifiers of the posts that were on screen and the number saved, and it
  starts again when the day name changes. Reading time grows only between signs of a reader,
  capped at a minute of grace for each gap, so an app left open on a desk stops counting about a
  minute after the reader walks away. Position reports are the sign of a reader and also the list
  of posts that were on screen; a confirmed bookmark is the sign of a post saved. The number of
  posts the filters hid today comes from the day buckets the filter tally already kept.
- The counters are Basalt's own measurements and never come from the site. They are written with
  the reading position on the same one second delay, and the logs never carry them.
- The card is drawn above the article of the post the engine marks, inside the same virtualized
  row, so the feed needs no row type of its own and the row is measured as it already is.
- "Keep reading" is reader state and stays in the interface: it hides the card until the boundary
  moves to another post.
- "Close Basalt for now" is a command on the required navigation plugin, so the palette reaches it
  like every other command, and the app exits through the same path the window close takes.

## Consequences

- The figures are honest only about what Basalt itself saw. A post read on the site in a browser
  is not counted, and neither is reading with the window in the background.
- The boundary assumes the feed is ordered newest first, which is what the site returns. A feed
  rotated for variety, as the browser preview does for the Following tab, shows no boundary.
- A day's identifiers are kept so that the same post is not counted twice, which costs a few
  kilobytes a day and nothing after midnight.
