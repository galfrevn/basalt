# Glyphs

## Status

Accepted.

## Context

The artboards draw their own icons: one stroke path each on a 24 unit grid, round caps and joins,
mostly at a 1.75 stroke. The app drew an icon library's components instead, and the palette kept a
third set of paths of its own. A pixel diff against the artboards named the result: the bookmark,
the views chart, the outward arrow, the repost arrows and most rail glyphs were visibly another
drawing, and the verified badge put a dark tick where the design draws a white one.

## Decision

- Every glyph is a path string in one table, `ui/src/styles/glyphs.ts`, copied from the artboards
  where they draw it. A glyph the artboards never draw is drawn in the same hand: the same grid,
  the same strokes, built from the shapes the artboards already use.
- One component, `ui/src/components/icon.tsx`, draws any glyph. Size and stroke come from the
  tokens in `ui/src/styles/icons.ts`; a button keeps its own label and the glyph stays hidden from
  assistive technology, or carries its own label when it stands alone.
- The verified badge is two paints, a filled seal in the accent and a tick in the accent's
  foreground, so it is its own component, `ui/src/components/verified.tsx`.
- The vendored palette and empty state take their icons from the app as nodes, so they draw the
  same glyphs. The icon library is no longer a dependency.

## Consequences

- An icon change is one line in the table, and a glyph whose path is not in it cannot be drawn: the
  type only accepts the table's values.
- The palette's commands, the rail, the post actions and the menus draw the same shapes.
- An empty state tells one glyph from the next by its path, so changing the glyph still crossfades.
