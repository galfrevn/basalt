# Bundle

## Status

Accepted.

## Context

The production entry chunk was 657.5 kB raw and 211.9 kB gzip, over the 500 kB warning. It
carried the six dialogs (settings, shortcuts, filtered, palette, composer and media viewer) with
the Radix dialog, popover, switch and arc palette code only they use, and the browser preview
data, which the native app never reads.

Switching screens re-rendered both hidden home tabs, and loading a page at the end of a feed
re-rendered the content of every mounted row.

## Decision

- Each dialog loads the first time it opens and stays mounted after that, so closing still
  animates. The dialog chunks are prefetched on idle after home has painted, with the screens.
- The preview transport is imported only when the app runs outside Tauri.
- React, React DOM and the scheduler form their own chunk. Motion is not grouped, so its layout
  and drag features keep loading on demand.
- Hooks select the smallest value a component needs: `useRouteValue` for whether a surface is
  active or the header can go back, and `useSurfaceFeed` for the feed of its own surface only.
- A post row keeps its position and selection on the article and its content in a memoized body.

## Consequences

The initial JavaScript is 554.9 kB raw and 183.7 kB gzip in twelve chunks, from 657.5 kB and
211.9 kB in one; the entry itself is 131.3 kB raw. The build no longer warns. A dialog opened
before the prefetch runs waits for its chunk once.

Frame figures come from headless Chrome at 60 Hz against the production preview, so they
measure main-thread work per frame, not presented frames at 120 Hz. Over four interleaved runs
of a scripted session, scrolling home stays near 0.6 ms of main-thread work per frame at the
median, and the frame that appends a page fell from a median of 11.7 ms to 6.7 ms. Images decode
off the main thread. Each switch between screens still has one or two frames over 8.3 ms, with
the longest at a median of 16.1 ms, down from 22.9 ms: mounting the new screen, the sidebar
highlight's layout animation, and arc's segmented control and tooltips, which read layout in
effects and re-render every tooltip when one opens.
