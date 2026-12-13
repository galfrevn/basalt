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

## Consequences

- A whole-artboard diff is proof. Home went from 18.6 to 1.5 per cent, and what is left names real differences: icon shapes, a missing reading time on link rows, a single placeholder tone where the drawing uses one per person.
- A fixture is written from the artboard's own HTML, so writing one needs no access to the renders.
- The fixture surface is only what has been shown to work. Driving the pointer and the hint overlay from a fixture did not, and is not offered.
