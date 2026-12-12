# Prefetch

## Status

Accepted.

## Context

An image started downloading only when its row mounted, one viewport before it scrolled into view.
A jump of two screens or a fast scroll therefore showed empty media boxes for one round trip and
the transfer of every photo on the new screen. Opening a post's photo asked for a larger variant
than the feed shows (the viewer asks for the photo's natural size, the feed for its column slot),
and opening a profile asked for a larger avatar than the row's, so both waited on the network
again. The feed asked for the next page only when its end came within one viewport, so a reader
scrolling faster than a page arrives met the loading spinner at the bottom.

## Decision

- **Rows ahead.** The layout keeps the scroll direction from its own offsets: a correction for a
  measured row or a change of the header offset does not count as travel. It names the rows of the
  next viewport beyond the overscan in that direction and announces them only when they change. A
  feed that knows its rows' images (the timeline: avatar, link card picture, up to four photos or
  posters, the quoted post's avatar and media, each at the size its slot will ask for) hands those sources to the
  host's prefetch, which waits for an idle moment (at most 300 ms), puts intent first, drops
  repeats and sends nothing when the wish did not change. A row that leaves the window or a change
  of direction replaces the wish.
- **Downloads.** The `prefetch_images` command parses each `media://` address, picks the variant
  the engine would serve, skips what is on disk or already downloading, and replaces the waiting
  line with the newest wish. At most four downloads run at once, on their own threads, never on
  the main thread. They only write the disk cache: nothing is decoded and nothing is sent to the
  interface. An image shown while it is being prefetched shares the same download.
- **Intent.** A selection that rests on a post for 150 ms, or a mouse pointer that rests on a row
  for 100 ms, asks for the first photo at the viewer's size. A pointer that rests on an avatar or
  a name asks the engine for the cached portrait and warms the avatar at the profile header size.
  A scroll cancels a pending pointer rest, and a newer rest replaces the older wish. Nothing here
  navigates the hidden page or touches a linked article.
- The profile banner is not prefetched. A portrait carries a banner only for a profile already
  visited, and that visit left the banner at the header size on disk; any other banner's address
  is known only after the hidden page shows the profile, which would mean navigating it on hover. Screen code is not prefetched on intent either: the shell loads every screen and dialog
  chunk when the browser is idle, at most 1.5 s after the home feed first paints.
- **Earlier paging.** The layout keeps a smoothed scroll speed from its offsets and the time of
  each scroll event (100 ms smoothing, no layout reads) and resets it after a 150 ms pause, so one
  jump is not a fast scroll. The feed asks for more when the end is within one viewport or within
  two seconds of travel at that speed, whichever is farther. The same page is asked for again at
  most once per second, and a page that lands may ask for the next one at once. The screens
  remember which page they asked for, so the same page is never requested twice in flight.

## Consequences

Measured in the browser preview, built from main and from this change, in headless Chrome at
1100 by 820 points and a device scale of 2. Every image request was intercepted and answered with
a stand-in (a 102 kB photo, a 7.6 kB avatar) after 250 ms of latency over one shared 3 MB/s link,
so the network is the limit, not the processor. Five runs per side, alternating, median with the
range; the load average moved between 4 and 23 on 11 cores from other work, and the ranges stayed
narrow. An image is late when it was on screen for more than 50 ms before it decoded.

| Scenario                                  | Measure              | Before                    | After                |
| ----------------------------------------- | -------------------- | ------------------------- | -------------------- |
| Six jumps of two screens, 1.5 s apart     | late images          | 8 of 26                   | 1 of 26              |
|                                           | 90th percentile wait | 397 ms (395 to 401)       | 22 ms (15 to 22)     |
|                                           | total wait           | 3,257 ms (3,255 to 3,280) | 450 ms (424 to 454)  |
|                                           | fetched, never shown | 2.25 MB, 928 kB           | 2.25 MB, 928 kB      |
| A fling at 3 px/ms for 4 s                | late images          | 21 of 49                  | 0 of 65 (0 to 1)     |
|                                           | total wait           | 2,315 ms (2,285 to 2,569) | 59 ms (52 to 105)    |
|                                           | fetched, never shown | 2.35 MB, 409 kB           | 2.66 MB, 409 kB      |
| Scrolling at 1.5 px/ms for 20 s           | time held at the end | 2,933 ms (2,917 to 2,934) | 0 ms                 |
|                                           | spinner on screen    | 3,666 ms (3,650 to 3,667) | 0 ms                 |
|                                           | distance             | 25,934 px                 | 30,009 px, all of it |
| Two screens read at 0.24 px/ms, then stop | fetched, never shown | 314 kB, 4 images          | 739 kB, 10 images    |

- The one late image after a jump is an avatar on the first jump, before any scroll gave a
  direction. The fling went further after the change because paging kept up, so it showed and
  fetched more images.
- With the speed lead turned off and the paging guard kept, the 20 s scroll held at the end for
  2,933 ms (2,800 to 2,934), the same as before: the lead makes the gain. Without the guard the lead
  stalled the preview, whose load more settles after the new page renders, and one probe held at
  the end for 13.8 s.
- A reader who stops pays for one screen of images they may not look at: 6 more images and 424 kB
  in the read scenario. In the app those stay in the disk cache for when they scroll on.
- Only the app with a real session can show the intent gain: in the browser preview an image
  address does not change with its size, so the viewer and the profile header already reuse the
  feed's image there.
