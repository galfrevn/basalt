# Screens

## Status

Accepted.

## Context

Every screen other than home (profile, a post with its replies, search, notifications, bookmarks,
lists, a list, the article reader and the dialogs) already renders its rows through the shared
virtualized `Feed`, so none of them mounts more than about two viewports of rows. A count of
React renders while scrolling each screen in the browser preview found three kinds of wasted work:

- Each status change of a feed (loading more, then ready) re-rendered the profile header, the
  segmented tabs of home, profile, notifications and search, the screen switcher and the filtered
  row in the sidebar. The segmented control reads layout in its effects.
- A post row is about 139 React components, and its two arc tooltips (the time and open in
  browser) are 48 of them. Every arc tooltip re-renders when any tooltip opens or cools down, so a
  pause in a scroll re-rendered the tooltips of every mounted row, about 400 tooltip renders in a
  few seconds of scrolling.
- Each action button formatted its spoken count with a new locale lookup, about 30 times slower
  than one shared number format in Chrome.

## Decision

- The tabs and the profile header are memoized, and the screen switcher and the filtered row
  select only the boolean and the count they read.
- Tooltips inside rows render only their trigger until a pointer moves over it or it takes focus.
  Focus returns to the remounted trigger, so keyboard users still get the tooltip.
- Spoken counts share one number format.
- Rows that only enter the overscan mount in a deferred render, as recorded in
  `virtualization.md`.

## Consequences

Measured in the production preview in headless Chrome at 1440 by 900, two alternating runs per
side, as the median count of main thread tasks over 8.3 ms in each scroll segment:

| Screen        | Before | After |
| ------------- | ------ | ----- |
| Profile       | 17     | 2     |
| Profile media | 5      | 1     |
| Bookmarks     | 16     | 2     |
| A list        | 12     | 3     |
| Search posts  | 17     | 4     |
| Search people | 8      | 7     |
| Home          | 16     | 3     |

A post with its replies, notifications, the reader and search media had no task over 8.3 ms
before or after. Tooltip renders while scrolling a profile fell from 410 to none, and the tabs and
profile header from 42 renders to none. A probe that measured the uncovered area of the viewport
on every frame found none, at normal or fast scrolling speed.

Each appended page changes the total every row announces, so every mounted person row rendered
its avatar, name and bio again. With the body in a memo of its own, scrolling search people in the
preview went from 1763 to 240 renders caused by new props, and from 6477 to 5325 renders in all. In
three alternating runs in this wave, search people had no task over 8.3 ms before or after, with a
frame p95 of 3.07 and 2.88 ms; a person row mounts in 0.03 to 0.04 ms. Switching the tabs of a
profile, search or notifications remounts the screen, so a switch still has one or two frames over
8.3 ms. Keying the screen without its tab was measured in the production preview, three alternating
runs per side of opening a profile and switching its tabs nine times, then six notification tab
switches. Profile tasks over 8.3 ms went from 9, 9 and 10 to 7, 6 and 9, and their time from 135,
128 and 144 ms to 92, 80 and 98 ms; notifications showed no consistent difference. Most switches
still had a task over 8.3 ms from mounting the rows of the new tab, and a kept screen would carry
the scroll offset and the end of feed tracker of one tab into the next, which skips loading more
when both tabs are near their end with the same number of entries. The screen stays keyed by its
tab. The first opening of the settings, palette and shortcut dialogs has one frame of 26 to 46 ms,
from loading and mounting arc components. Tooltips in the sidebar, the title bar and the media
viewer still use arc's tooltip directly; since `chrome.md`, opening one no longer re-renders the
others.
