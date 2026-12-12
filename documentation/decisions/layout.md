# Layout

## Status

Accepted

## Context

Basalt grows from one home column into every reading surface: home, search, notifications,
bookmarks, lists, profiles and a post with its replies. Each needs a place in one frame that
feels native on macOS, stays readable at any window width, and lets the reader shape it
without slowing the feed below 120 frames per second.

## Decision

- A sidebar on the left holds the destinations, the filtered counter, the settings and the
  collapse control. It is a fixed track of `--spacing-sidebar`, or `--spacing-rail` when it folds
  into an icon rail whose icons keep their place, painted with the theme background. Each row
  names itself in a small tooltip.
- The content sits flush against the sidebar and takes the rest of the width: when the window
  grows, only the content grows, to the right. Its left border, its header, the borders between
  rows and the selection background span the whole content area. Focus mode, which hides the
  sidebar, centers a bordered column of the reading width instead.
- What is read inside a row stays at the reading width, the `--container-reading` token: the
  column width the reader chose plus the avatar gutter and the row padding. The
  `reading-padding` utility pads each row on the right by whatever the content area has beyond
  that width, measured in container units of the screen, so a row's text, media and actions never
  grow past the reading width and a row keeps its height once the window is wider than it. Tabs,
  the new posts notice, the loading row and empty states sit within the same width; profile and
  list banners span the content area.
- Each screen brings its own header, sticky at the top, with a title, a back button when a view
  is stacked and an optional row of tabs. The whole content area scrolls.
- The context panel on the right is off by default, toggled with `]` or the button in the
  title bar, and slides over the main column without moving it, as recorded in `chrome.md`.
- The layout preferences (sidebar collapsed, column width, density and context panel) live in
  the Rust model next to the theme, are saved in `preferences.json` and change through one
  `set_layout` command that carries the whole layout.
- The route (a destination and a stack of views) lives in the interface host, because it is a
  view of the data and not a rule about it.
- Width and density are data attributes on the shell that switch CSS tokens, so changing them
  restyles the rows without rendering a single post again. Collapsing the sidebar changes only the
  width of its track; the content follows its edge in the same frame and never slides apart from
  it.
- Incoming snapshots are reconciled with the previous one, so a feed whose posts did not change
  keeps its references and memoized rows skip rendering.
- Home stays mounted while another screen shows, hidden with `content-visibility`, so going back
  keeps its scroll position and does not rebuild the feed.

## Consequences

- New screens render inside `Screen` and only add content; they get the header and the scroll
  below the title bar strip for free. A new kind of row uses `reading-padding` instead of
  `px-space-4` to stay at the reading width.
- Past the reading width, a wider window adds empty background to the right of each row instead
  of longer lines: text stays readable and media keeps the size its image was requested at.
- Scrolling home for 300 frames in the production preview in headless Chrome, at 1600 and 2200
  pixels wide, held every frame on both sides (95th percentile 17.2 to 17.5 ms against a 16.7 ms
  frame) with the same layout and style counts; main thread time was 479 to 596 ms before and
  377 to 548 ms after, within the spread of the runs.
- Destination shortcuts are plain digits, like the other single-key shortcuts; a screen that
  needs digits for its own use must pick other keys.
- A preference change sends the whole layout, so two quick changes cannot interleave half of
  each.
