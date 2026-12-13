# Panes on the window ground

## Status

Accepted.

## Context

The redesign foundation gives every screen one inset panel: a rounded surface
with a hairline ring, flush against the rail and inset from the right and bottom
edges. The reading pane and the columns artboards draw something else. Each pane
is its own card, the window ground shows in a six pixel gap between the cards and
after the rail, and no panel sits behind them. The focus artboard drops the rail
and the title bar's content and leaves a thirty-two pixel drag strip with dimmed
traffic lights.

Until now the shell drew its panel first and the split and the deck filled it, so
the ground never showed between the cards. Focus mode hid the bar's content with a
rule that reached into the bar's markup by position, and the columns deck shared
the bar with the focused column's own title.

## Decision

- The frame names the arrangement it is about to draw as one value: a deck with
  its columns, a split with its two surfaces, or a single surface. The panel's
  background and ring are drawn only for the single surface; the split and the
  deck draw their own cards and the frame opens a gap after the rail.
- `ScreenTitle` renders nothing in focus mode, so the bar is empty whichever
  arrangement is on screen, and no rule needs to know the bar's shape.
- Focus mode no longer narrows the reading column. Every other screen fills its
  panel, and the artboard shows focus mode doing the same.
- A column nobody has opened renders no screen at all. Its footer already says it
  is not loaded, and the screen underneath could only show placeholders that will
  never resolve.
- Adding the shown screen as a column converges: a screen that is already a column
  is focused and the column set is left alone.

## Consequences

- Anything the frame layers over the panes, the connection notice, the toast and
  the focus hint, still sits above all of them, because the frame keeps the
  positioning context it had.
- The frame now reads the route to pick the arrangement, so it re-renders when the
  reader navigates rather than only when the layout changes. Navigation already
  re-renders the screen below it.
- In focus mode a reader on a wide window gets long lines. The column width
  setting does not apply there, as it does not apply to any other screen.
