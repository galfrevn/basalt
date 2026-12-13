# Warming the command palette

## Status

Accepted.

## Context

The first command palette of a session cost far more than every later one. Two things paid for
that. The dialog is a lazy component behind a suspense boundary, and rendering the boundary for
the first time showed a null fallback and then held the content for React's fallback throttle of
300ms; mounting every dialog while the page is idle fixed that part. What was left was a 24.7 to
26.0ms task inside the keypress, against 7.8 to 9.0ms for the second open of the same page.

A trace of that task shows where the difference goes. Laying out the palette costs 8.6 to 8.9ms
the first time and 0.4 to 0.9ms every time after, for the same 208 dirty objects, because the
first layout shapes the text and loads the faces it needs. The rest is the first run of the
palette's own code, of the dialog primitive, and of the layout feature the animation library
fetches when a component with a `layout` prop first mounts.

Measurements that did not earn their place: preloading the animation library's layout feature
during idle time, which left the open where it was and added a 10.6 to 11.5ms task after it,
because the feature then measures every row it mounts; and building no rows in the opening frame,
which only took the open from 24.8 to 20.6ms, since the rows are about four of those milliseconds,
and which would make the results frame grow from nothing on every open.

## Decision

When the palette mounts closed, render its content once in a hidden container, for the two frames
it takes to build every row, and then drop it. The container is `aria-hidden`, `inert`,
`visibility: hidden` and `contain: strict` at the top left corner, with the width the dialog gives
the palette, so the rows wrap and the text is shaped exactly as they will be when the reader
opens it. Nothing is painted and nothing is reachable.

## Consequences

Measured on the production bundle in headless Chrome at 1280 by 900 with `?posts=400`, five cold
page loads a side, one open each, at 1x: the opening task falls from 24.7 to 26.0ms to 10.0 to
11.0ms, the frame after it from 10.3 to 12.0ms to 5.6 to 8.2ms, and the keypress reaches a drawn
palette in 11.3 to 17.6ms instead of 26.1 to 27.4ms. A second open in the same page also improves,
from 8.0 to 9.0ms with a 9.2 to 9.4ms frame behind it to 7.3 to 7.9ms with 5.6 to 6.0ms, because
the layout feature and the shaped text are already warm. At 4x the opening task falls from 100.0
to 108.2ms to 42.4 to 45.6ms.

The warming itself costs two tasks, 15.2ms and 10.2ms, about 385ms after navigation and right
after the feed is painted. No frame was dropped around them: every `BeginFrame` in that window
reached its `DrawFrame`. They are still longer than one 120 frames per second frame, so the cost
is moved rather than removed.

One task is still over the 8.3ms budget: the open itself, at about 10ms. About 3.4ms of it is the
style recalculation of the whole document that the modal dialog forces when it sets
`pointer-events` on the body, which every open pays, warm or cold, and which a non-modal dialog
would avoid at the price of the focus trap and of hiding the rest of the app from a screen reader.
The remaining 2.6ms is the first run of the dialog primitive's own code, which this warming does
not cover, because opening a hidden dialog to warm it would hide the whole app from a screen
reader for as long as it is mounted.
