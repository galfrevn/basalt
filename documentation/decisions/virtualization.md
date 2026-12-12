# Virtualization

## Status

Accepted.

## Context

Every reading surface is a long list of posts that grows as the reader scrolls, and every screen must hold 120 frames per second. With every post mounted, a few hundred posts made each selection change re-render the whole list (about 150 ms a key press) and each appended page re-render every row.

Posts have variable heights: text, photos, quotes and reposts. The list must keep the selected row in view for `j` and `k`, load more near the end, and keep the reading position when new posts arrive at the top.

## Decision

- `ui/src/components/feed` holds one generic `Feed` that takes items, a key, a height estimate and a row renderer. Every surface uses it.
- Only the rows within one viewport above and below the visible area are mounted, plus the selected and the focused row, so keyboard focus and VoiceOver never lose their row.
- Rows that only enter the overscan mount in a deferred render that React can interrupt, so a scroll frame does not wait for them. When the rows already mounted do not cover the visible area, as after a jump, or when the items change, the rows mount in the same frame as before.
- Each row is measured once by a `ResizeObserver` and its height is cached by its key. Rows are positioned with `transform` from the cached heights; scroll handlers are passive and only read `scrollTop`.
- When a row above the viewport is measured for the first time, or rows are prepended, the scroll position moves by the difference, so the row being read stays still. The engine's own scroll anchoring is turned off, so it never adds a second correction and every web view behaves the same.
- The virtualizer is our own small module rather than a library. TanStack Virtual was tried: it saves little over these few hundred lines and the linter flags its hook as incompatible with the React compiler.
- Snapshots from the core keep the identity of every post that did not change, so rows memoize on their props and re-render only when their own post changes.

## Consequences

- A new surface gets virtualization, selection scrolling, load more and stable prepends by rendering a `Feed`.
- Heights are estimated until a row is first seen; a poor estimate costs one scroll correction, never a visible jump.
- The scroll container is a native overflow element, so scrolling stays on the compositor and scroll bars follow the system setting.
