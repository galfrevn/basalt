# Settings as a two-pane dialog

## Status

Accepted.

## Context

Settings used to be one scrolling column inside the shared dialog component:
appearance, layout, filters and plugins stacked under each other, with every
plugin's own controls expanded in place. The column grew past the window on a
small screen and a reader looking for one setting scrolled past three sections
of other ones.

The redesign draws settings as a dialog inset from the window edges with a 189
pixel navigation column on the left and one section at a time on the right.
Three questions had no answer in the artboards.

## Decision

**The dialog is its own surface.** The shared dialog component draws a header
with a title, a description and a close button above its body. The settings
artboards put the title in the navigation column and have no header, so the
dialog is built straight on the dialog primitive, the way the command palette
already is. The shared component is untouched, so the composer, the shortcuts
sheet and the palette keep theirs.

**Comfortable and Wide stay.** The reading column is no longer capped: posts
fill the panel. Column still decides how wide a linked article reads, how wide
focus mode and the empty states are, and how wide the media grid in search and
the toasts are. It is 600 points comfortable and 720 wide. A setting that
changes nothing would have been deleted; this one changes five surfaces.

**A plugin keeps its own settings behind a disclosure.** The artboard draws
every plugin as one flat row: title, an optional Required chip, one line of
description and a switch. Four plugins have settings of their own (the local
bridge's address and token, pausing history, how What I missed ranks, and which
model the assistant uses). Those rows carry a chevron after the description that
opens them in place, and only while the plugin is on. At rest the list reads as
the artboard draws it, and no control was dropped.

**The layout footnote says only what the app does.** The artboard's footnote
promises a single column and a reading sheet below 900 points. The app has no
such fallback yet, so the footnote says that Split and Columns need a wider
window and what Column decides, and will say the rest when it is true.

## Consequences

- `ui/src/settings/` holds the dialog, its sections and the font pickers.
  `ui/src/shell/settings.tsx` is gone.
- The sections are reachable from the navigation column only. A command that
  wants to land on one would need the dialog to take a section.
- The plugin list is sorted with the required plugins first, as drawn. The
  activation order in `plugins/index.ts` is unchanged.
- The switch is drawn at 34 by 20 everywhere, which is the only size the design
  draws.
