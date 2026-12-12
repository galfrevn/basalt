# Tabs

## Status

Accepted.

## Context

Home, profiles, search and notifications switched tabs with the vendored segmented control: a
filled track with a pill that read as a row of buttons, and that read layout in its effects. Each
Home tab is its own mounted screen, and a profile, search or notifications tab switch remounts the
screen, so the strip that shows the new tab is never the one the reader clicked.

## Decision

- `ui/src/screens/tabs.tsx` renders its own `tablist`: equal width text tabs on the header
  background, secondary when inactive, primary and medium weight when selected, with one tab stop
  and arrow, Home and End keys.
- A short accent underline is positioned with `transform` only, from `--tab-position` and
  `--tab-count`, so it needs no layout read.
- The strip that becomes shown remembers which tab of the same group was shown last and restarts
  a CSS animation from that position, so the underline slides even though the strip is new. With
  reduce motion the animation is removed.
- A keyboard switch moves focus to the selected tab of the strip that becomes shown.

## Consequences

- Tab sizes are tokens: `--spacing-tab`, `--tab-indicator-width`, `--tab-indicator-thickness`
  and `--tab-indicator-radius`.
- In a render count of the preview, switching Home tabs rendered the same feed components as the
  segmented control did (6 posts, 10 rows and 5 feeds one way, 5, 9 and 3 back, over two runs),
  plus the two tab strips whose shown state flips.
