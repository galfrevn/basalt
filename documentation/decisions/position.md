# Reading position

## Status

Accepted.

## Context

Home has two independently ordered feeds. A reader returning after a restart needs their place
without loading older pages automatically or moving every row when newer posts arrive.

## Decision

- The engine keeps the first three rows from the top of the reading area, each with its offset,
  separately for each Home tab. Position updates are saved after one second without a change,
  alongside the other preferences.
- The first non-placeholder page may request a restore to the first saved row that it contains
  and that is visible. When none is present, the feed stays at the top.
  The interface acknowledges the request after positioning the virtualized feed. A missing or
  filtered post does not trigger later pagination or a delayed restore.
- The engine also keeps the newest visible post seen on each tab. If visible posts precede it, the
  snapshot identifies its row and the interface overlays a divider without changing row heights.
- Settings can disable position saving and restoration. The separate seen-post marker remains active.

## Consequences

- Returning to an older post outside the first page starts at the top instead of loading pages.
- A preference change does not flush a pending position before its debounce expires.
- The marker depends on the remembered post remaining in the visible feed.
