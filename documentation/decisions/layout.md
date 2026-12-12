# Layout

## Status

Accepted

## Context

Basalt grows from one home column into every reading surface: home, search, notifications,
bookmarks, lists, profiles and a post with its replies. Each needs a place in one frame that
feels native on a translucent macOS window, stays readable, and lets the reader shape it
without slowing the feed below 120 frames per second.

## Decision

- A sidebar on the left holds the destinations, the filtered counter, the settings and the
  collapse control. It sits on the window's glass, folds into an icon rail whose icons keep
  their place, and shows each shortcut in a tooltip.
- The reading column stays centered in the space beside the sidebar.
  Each screen brings its own header, sticky at the top, with a title, a back button when a view
  is stacked and an optional row of tabs. The whole space scrolls, not only the column.
- The context panel on the right is off by default, toggled with `]` or the button in the
  title bar, and slides over the main column without moving it, as recorded in `chrome.md`.
- The layout preferences (sidebar collapsed, column width, density and context panel) live in
  the Rust model next to the theme, are saved in `preferences.json` and change through one
  `set_layout` command that carries the whole layout.
- The route (a destination and a stack of views) lives in the interface host, because it is a
  view of the data and not a rule about it.
- Width and density are data attributes on the shell that switch CSS tokens, so changing them
  restyles the column without rendering a single post again. Collapsing the sidebar moves the
  column by a transform from its old center to the new one.
- Incoming snapshots are reconciled with the previous one, so a feed whose posts did not change
  keeps its references and memoized rows skip rendering.
- Home stays mounted while another screen shows, hidden with `content-visibility`, so going back
  keeps its scroll position and does not rebuild the feed.

## Consequences

- New screens render inside `Screen` and only add content; they get the header and the scroll
  below the title bar strip for free.
- Destination shortcuts are plain digits, like the other single-key shortcuts; a screen that
  needs digits for its own use must pick other keys.
- A preference change sends the whole layout, so two quick changes cannot interleave half of
  each.
