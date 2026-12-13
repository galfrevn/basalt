# Artboard previews

## Status

Accepted.

## Context

The interface is drawn as 67 artboards, and a change is only finished when the app matches the drawing. Comparing a screenshot of the app against an artboard was useless as proof: the browser preview showed its own sample people, texts, counts and photos, while the artboard drew its own, so every text run and every avatar differed and a whole-artboard diff sat near twenty per cent whatever the layout did. The numbers measured the sample data, not the design.

A proof needs the app to render the artboard's own content, so that what remains is a real difference in layout, spacing, type or colour.

## Decision

- `?artboard=<name>` in the browser preview loads a fixture for that artboard. The branch is behind `import.meta.env.DEV` and behind the absence of the native bridge, so no release and no native build can reach it.
- A fixture is one file, one lowercase word, under `ui/src/preview/artboards/`, typed against the generated model types; `registry.ts` maps artboard names to fixtures.
- A fixture holds the snapshot the artboard draws and the interface state it was drawn in: destination, selection, the open overlay with its own state, and how many posts arrived while the reader was away.
- `ui/src/preview/artboard.ts` turns a fixture into a `Transport` that answers from it, and applies the interface state to the host after the first paint.
- The clock is frozen to the fixture's instant, so relative times read as they were drawn.
- Where an artboard draws a flat placeholder, the fixture passes a generated SVG data URL of that colour and size, so the media box and the avatar discs match without a network request.
- A fixture may hold one gesture: the pointer resting on a point (a hovercard opens), a secondary click on a point (the post menu opens), or the hint overlay turned on. The gesture runs only once the feed has rows and has not scrolled for thirty frames, after any arrivals. Run earlier, the restore and arrival scrolls dismissed the waiting hovercard, the overlay measured an empty feed and drew no badges, and the click landed on no row. A hovercard reads the person from the fixture's portraits.
- An artboard that draws one component, not a window, names it as the fixture's piece: the real post card or the real rail is rendered alone at the artboard's size, theme and accent.
- `tray.html?artboard=<name>` gives the menu bar popover the fixture's snapshot and frozen clock. The artboard draws the popover over a desktop and a system menu bar that are not the app's, so the parity shot composites the popover page over the artboard's own backdrop at the drawn place.

## Consequences

- A whole-artboard diff is proof. Home went from 18.6 to 1.5 per cent, and what is left names real differences: icon shapes, a missing reading time on link rows, a single placeholder tone where the drawing uses one per person.
- A fixture is written from the artboard's own HTML, so writing one needs no access to the renders.
- The fixture surface is only what has been shown to work. A gesture is dispatched as the event the reader's pointer or keyboard would send, so the app's own hover, menu and hint code runs unchanged; the preview only waits for the feed to settle.
- The app shows one hovercard at a time, so an artboard that draws two can only be matched on one.
