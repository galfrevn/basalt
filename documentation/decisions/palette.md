# Opening the command palette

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

Warming the palette brought the open to about 10ms and left one cost that neither warm nor cold
opens could avoid. A modal dialog writes `pointer-events: none` on the body to keep the pointer
out of the page behind it. That property is inherited, so the write restyles every element in the
document. Timed in the page itself over its 766 elements, the write costs 1.0 to 1.6ms, and an
open pays for it twice. The two other things the modal dialog does cost almost nothing by the
same measurement: the stylesheet its scroll lock adds costs 0.1 to 0.2ms, and marking the body's
children `aria-hidden` costs 0.0 to 0.1ms.

## Decision

When the palette mounts closed, render its content once in a hidden container, for the two frames
it takes to build every row, and then drop it. The container is `aria-hidden`, `inert`,
`visibility: hidden` and `contain: strict` at the top left corner, with the width the dialog gives
the palette, so the rows wrap and the text is shaped exactly as they will be when the reader
opens it. Nothing is painted and nothing is reachable.

Open the palette as a non-modal dialog and keep every part of modality by hand, so the body is
never written to. A focus scope with `trapped` wraps the content, so the keyboard cycles inside
the palette and nothing takes it out; the content also refuses the dismissal a focus move outside
would otherwise cause. The content hides every other element of the document from assistive
technology for as long as it is mounted, through the same call the modal dialog made. The scrim
is a plain element inside the dialog's portal, where the primitive's own presence gives it the
exit animation it had; it covers the window, so a press outside lands on it and closes the
palette, and a wheel over it finds nothing to scroll behind it. Escape, the dialog role, the
label and the return of the keyboard are the primitive's own and did not move.

The scroll lock the modal dialog installed is gone with it. Nothing in the app scrolls the
document, and the scrim already stops the wheel from reaching the feed.

## Consequences

Measured on the production bundle in headless Chrome at 1280 by 900 with `?posts=400`, five cold
page loads a side, one open each, at 1x: warming took the opening task from 24.7 to 26.0ms down
to 10.0 to 11.0ms, the frame after it from 10.3 to 12.0ms to 5.6 to 8.2ms, and the keypress
reached a drawn palette in 11.3 to 17.6ms instead of 26.1 to 27.4ms. At 4x the opening task fell
from 100.0 to 108.2ms to 42.4 to 45.6ms.

The warming itself costs two tasks, 15.2ms and 10.2ms, about 385ms after navigation and right
after the feed is painted. No frame was dropped around them: every `BeginFrame` in that window
reached its `DrawFrame`. They are still longer than one 120 frames per second frame, so the cost
is moved rather than removed.

Dropping the modal brought the rest, measured the same way with eight cold page loads a side and
one open and one reopen each. At 1x the opening task falls from 9.7 to 10.8ms down to 5.8 to
6.3ms, the second open from 7.3 to 7.6ms to 3.7 to 4.7ms, and the frame after the open from 6.7
to 8.3ms to 6.2 to 7.4ms. No task from the open to the end of its burst passes 8.3ms in any of
the eight runs, where one of the eight did before. At 4x the opening task falls from 43.1 to
48.2ms to 23.8 to 31.2ms and the second open from 37.5 to 42.2ms to 17.3 to 19.9ms, over ten of
eleven runs; the eleventh recorded 117.0ms with no paint after the open at all, so its keypress
did not meet a settled page, and three further runs were taken instead of dropping it silently.

The accessibility tree is the same tree the modal dialog produced. Read through the protocol with
the palette closed, 184 nodes outside the dialog are exposed and there is no dialog; with it open,
391 nodes are exposed, all of them inside the dialog and none outside it, and 373 are ignored for
being `aria-hidden`; after it closes, the 184 are back. In the page itself, an open now writes
nothing to the body and adds no stylesheet, where it used to write once and add one; the keyboard
is still inside the palette after four tabs; the feed keeps its scroll offset through a wheel
over it; Escape puts the keyboard back where it was; and a press on the icon rail lands on the
scrim and closes the palette. Nothing drawn changed: the palette, the people palette and home are
pixel for pixel what they were.

The dialog's focus scope and its aria-hidden helper are now direct dependencies of the interface
workspace, pinned to the versions the dialog itself resolves, so there is one copy of each in the
bundle and one stack of focus scopes at runtime.
