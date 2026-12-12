# Speed

## Status

Accepted. Image variants are now chosen per slot by the image cache; see [images](images.md).

## Context

The production entry chunk was 641.08 kB raw and 207.67 kB gzip, and long post text measured
layout for every mounted row. The preview first painted a post at 495.5 ms in one uncached
headless development run, measured from navigation start to two animation frames after the first
post entered the document.

## Decision

Load non-home screens lazily and prefetch them during idle time after the first paint. Split the
animation, interface primitives and icons into separate chunks. Clamp long text in CSS to
`--post-text-lines` lines and measure its real overflow in a layout effect, so the expansion control
appears in the same frame as the text and only when the text overflows. The result is cached by
post, text, width and font, so a row the virtualizer mounts again skips the overflow read, and a
`ResizeObserver` measures again when the width changes. Choose image variants in the contract based
on the number of media slots, and use a 200-pixel row avatar for the 40-pixel display. Development
preview marks record navigation start and the first painted post without collecting post content.

## Consequences

The entry chunk is 382.80 kB raw and 120.38 kB gzip. Its initial preloaded JavaScript chunks total
663.80 kB raw and 217.69 kB gzip, compared with the previous 641.08 kB raw and 207.67 kB gzip
entry, so initial transfer did not decrease despite removing the large chunk warning. Other screens
are fetched after the first paint. One comparable preview run reached the first post at 434.3 ms;
single development runs are noisy and are not a native startup benchmark.

A line estimate was tried first and replaced, because it showed the expansion control on text that
fit and left moderately long posts unclamped. The measurement reads the width and computed style in
a layout effect, which forces the layout of the rows mounted in that commit. Moving the reads into
the `ResizeObserver` callback was measured in the production preview at 1440 by 900, six scroll
gestures on home, three alternating runs per side: the forced layouts from post text disappeared,
but the same layout moved to the next forced read, so total layout time went from 148 to 153 ms to
162 to 169 ms and tasks over 8.3 ms from 2 to 3 to 2 to 4. React also renders an update from the
observer callback after the frame is painted, so the expansion control would appear one frame after
the text. The layout effect stays. Links below the clamp expand the text when they take focus, so
the full text remains reachable by keyboard. A development commit trace showed only the changed
selection rows rendering for sampled `j` and `k` presses and no existing row renders for a sampled
scroll. This is not an interactive profiler recording or a measurement of frame rate; those remain
to be verified.
