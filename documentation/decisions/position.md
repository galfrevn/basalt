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
- The feed resumed from disk at launch, or else the first non-placeholder page, may request a
  restore to the first saved row that it contains and that is visible. When none is present, the feed stays at the top.
  The interface acknowledges the request after positioning the virtualized feed. A missing or
  filtered post does not trigger later pagination or a delayed restore.
- A reader scroll acknowledges the restore whether or not the request has arrived, so a restore
  never fires after the reader has moved. A later first page merges into the tab's feed instead of
  replacing it (see the resume decision), so its row stays in place and a request still pending
  stays valid.
- The engine also keeps the newest row seen on each tab. If visible posts precede it, the
  snapshot identifies its row and the interface overlays a divider without changing row heights.
- The interface reports the rows 200 milliseconds after scrolling settles, and at once when the
  page is hidden or left, so the engine's flush on window close and exit sees the latest rows.
- Each stored row carries a rank that follows the shown order and survives pages added above or
  below. A position report compares the ranks of the reported row and the seen row, so it costs
  a few lookups and never runs the filter over the feed.
- Settings can disable position saving and restoration. The separate seen-post marker remains active.

## Consequences

- Returning to an older post outside the first page starts at the top instead of loading pages.
- A preference change does not flush a pending position before its debounce expires.
- The marker depends on the remembered post remaining in the visible feed.
