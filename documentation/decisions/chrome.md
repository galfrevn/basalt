# Chrome

## Status

Accepted

## Context

In the macOS app the window could not be moved, the context panel pushed the reading column
sideways when it opened, the collapsed sidebar was wider than its icons, and the sidebar felt slow
to hover, click and collapse.

- Every drag region asks the window to start dragging through a command that the default window
  permissions of Tauri do not include, so no drag region worked.
- The screens put their header at the very top of the window, under the traffic lights, and only
  parts of the top band were drag regions.
- Opening the panel added a spacer next to the main column, so the column moved by a transform
  every time the panel opened or closed.
- Changing any layout preference re-rendered the shell, the frame, the whole sidebar and every
  screen. Every arc tooltip re-rendered whenever any tooltip opened or cooled down, and the current
  sidebar row measured layout for a shared highlight.

## Decision

- The interface capability allows `core:window:allow-start-dragging`.
- A strip of `--spacing-titlebar` across the top of the window is the title bar and a drag region.
  It is painted with the theme background, opaque and without blur, in one piece over the sidebar,
  the content and the context panel. The sidebar, the screens and the context panel start below
  it; only the context panel toggle sits on it, and nothing sits under the traffic lights. The sign
  in bar keeps its own `--spacing-signin`, the height the engine leaves above the site.
- The window is opaque. It had the liquid glass and under window background effects on a
  transparent window, and the sidebar and the strip let that material show through, so the
  sidebar looked cut off from the solid content and the desktop showed behind the rail. The
  window now has neither the effects nor transparency, a standard titled window keeps its rounded
  corners and shadow, and the body, the strip and the sidebar are painted with the theme
  background. Only the interface webview stays transparent, so before the page paints the window
  shows the system window color instead of a white flash.
- Headers are opaque in every mode, focus mode included.
- The context panel is a sheet over the main column. It slides in from the right edge with a
  transform, or only fades with Reduce Motion, and carries a border and the `--shadow-sheet`
  shadow. The column never moves when it opens or closes. Collapsing the sidebar moves the content
  edge with the sidebar edge in the same frame, with no glide that could open a gap between them.
- The collapsed rail is the row height plus a small inset on each side, and the row inset centers
  the icon in that square, so icons keep their place when the sidebar folds.
- Components read single layout values with `useLayoutValue`, so a preference change re-renders
  only what shows it. The sidebar is memoized, each destination reads whether it is current, and
  the current row is a CSS background instead of a measured shared highlight.
- The vendored arc tooltip no longer subscribes every mounted tooltip to the shared warm state. The
  trigger reads it when the pointer first moves over it and opens at once when another tooltip was
  just open.
- Tooltips are small and colored like the theme: `--text-xs` text, `--space-1` by `--space-2`
  padding, the `--radius-tooltip` corner, the raised surface with the subtle border and the resting
  shadow, instead of the large inverted bubble. They show only the label; shortcuts stay in the
  command palette and the shortcuts sheet. This and the warm state above are the only edits to the
  vendored arc code, both in `components/arc/tooltip`.

## Consequences

Measured in the production preview in headless Chrome at 1440 by 900 with the same scripted pass:
pointing at eight sidebar rows long enough for their tooltips, clicking three destinations,
collapsing and expanding the sidebar twice, and opening and closing the panel twice. Two runs per
side; renders are React component renders, busy is main thread task time in milliseconds.

| Phase    | Renders before | Renders after | Busy before | Busy after |
| -------- | -------------: | ------------: | ----------: | ---------: |
| Hover    |     1606, 1618 |    1212, 1200 |    170, 173 |   166, 159 |
| Click    |       613, 613 |      187, 187 |    146, 144 |     97, 92 |
| Collapse |       474, 474 |      104, 104 |      60, 58 |     54, 56 |
| Panel    |       502, 502 |        66, 66 |      68, 68 |     52, 56 |

The hover renders left are the tooltips that open and position themselves. Main thread tasks over
8.3 ms stayed between zero and two per phase on both sides on this machine, too few to compare.
Whether the traffic lights fit the strip and whether the window drags can only be checked in the
macOS app.
