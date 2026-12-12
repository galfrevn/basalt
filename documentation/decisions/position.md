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
- Within a session every surface in the cache keeps its own place: the first three rows the
  reader last reported, in memory. Every feed screen reports them (Home, a profile, a list, the
  lists, bookmarks, notifications, search posts and people), 200 milliseconds after scrolling
  settles and when the screen is left. The offsets come from the virtualized feed's own scroll
  state, so the report sent while leaving never reads a scroller that is already detached.
- Opening a surface other than the current one requests a restore to the first of its rows that
  is still present and visible, through the same request, acknowledgment and cancellation as the
  startup restore. The interface lands one restore per visit. A page that arrives later as a
  prepend or an append keeps a pending request; a replacement drops it. The session place does not
  depend on the setting, which governs only what survives a restart; turning the setting off drops
  a pending request.
- Prepended rows never move the reader, even at the very top: the feed anchors the row at the top
  of the reading area and moves the scroll position by the new rows. Only a feed header still in
  view, as on a profile, keeps the new rows under it. On Home they wait behind the new posts
  notice, which counts them until the feed itself reports showing the top.
- The engine still moves the hidden page on every return. Loading more, the newer posts poll on
  Home and actions all act on the hidden page and assume it shows the current surface. Skipping the
  move while the cache is fresh would need a deferred move before each of them, and the site would
  then answer that later move with a fresh first page that replaces the cached rows below it. The
  cost is one page request per return, the same request the site's own tab makes; it was not
  measured, because only the native app with a real session makes it.
- Gestures that ask for the newest posts still go to the top: the notice, `.`, `g g` and `u`.
  Choosing Home in the sidebar while Home is shown changes nothing, as before.

## Consequences

- Returning to an older post outside the first page starts at the top instead of loading pages.
- A preference change does not flush a pending position before its debounce expires.
- The marker depends on the remembered post remaining in the visible feed.
- A screen that remounts on return shows its placeholders for one snapshot round trip, then its
  rows at the reader's place.
- When the site answers a return with a fresh first page that no longer contains the reader's
  row, the feed keeps its scroll offset but the rows under it change.
- Rows prepended above a reader at the top of a surface without the notice stay above until the
  reader scrolls up.
- A post with its replies and the search media grid do not keep a place.
