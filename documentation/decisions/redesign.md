# Redesign foundation

## Status

Accepted.

## Context

The redesign gives every screen one chrome: a 44 pixel integrated title bar on
the window background, a 52 pixel navigation rail beside it, and the reading
content in a rounded panel inset from the right and bottom edges. Each screen
puts its own title, breadcrumb, tabs, search field and actions in that bar.

The app before this change drew a sticky header inside the reading column, gave
the sidebar its own title bar spacer, and let the column run to the window edge.
The palette, type scale, radii and motion were ours rather than the design's.

## Decision

Keep the semantic token names the app and the component library already share,
and map the design's role words onto them rather than renaming:

| design role | token              |
| ----------- | ------------------ |
| ground      | `--background`     |
| inset       | `--surface`        |
| hover       | `--row-hover`      |
| selected    | `--row-selected`   |
| line        | `--border`         |
| soft line   | `--border-subtle`  |
| raised      | `--surface-raised` |
| text        | `--foreground`     |
| muted       | `--text-muted`     |
| nav         | `--text-secondary` |
| accent      | `--accent`         |
| like        | `--tone-pink`      |
| repost      | `--tone-green`     |

Renaming would change no pixels and would break every component that already
reads the shared names.

Give screens the title bar through a slot rather than a prop on the shell. The
shell owns the bar and hands its element down a context; `ScreenTitle` portals
three groups into it, and a second context tells a screen whether it is the one
the reader is looking at, so a deck column or a split pane that is not focused
contributes nothing. A screen that renders with no bar mounted falls back to
rendering its own header, which keeps `Screen` usable on its own.

Give the inset panel a top hairline rather than a ring on all four sides. The
artboards paint the line only along the top edge, where it follows the rounded
corners.

Keep all six themes. The design names four and fixes their palettes exactly;
Midnight and Slate follow the same two surface shape with their own values.

Stop capping the reading column's width. The design's split artboard puts a 762
pixel feed beside a 460 pixel pane, so the column fills whatever the panel gives
it. The reader's Comfortable and Wide choice still drives image resolution and
overlay widths.

Accept a muted tone below 4.5:1 on the chrome. The design's muted grey reaches
4.5:1 on the reading surface in every theme, but only about 3.4:1 to 4.3:1 on
the window background, on a hovered row and on the row the reader has selected
with `j` and `k`. The contrast test now asks 4.5:1 of the reading surface and
3:1 of the chrome, which is what WCAG asks of a user interface component.

The vendored arc foundation styles carried their own pastel accent for the dark theme, more
specific than the theme tokens, so every dark theme drew a lighter blue, violet or orange than the
design. Those eight overrides are removed; the accent comes from the theme tokens alone.

Other edits to the vendored arc components, each the smallest that lets the design be drawn:
the secondary and danger buttons carry their outline as a 1px inset ring and no layout border, and
leave their fill transparent, because every one of the twenty-nine outlined controls on the canvas
is drawn that way: no layout border anywhere, and the colour of whatever the control sits on. The
layout border also made each of them 2 pixels wider than it is drawn, so the ring settles them on
the drawn width without changing their height. The two places the canvas paints a fill behind one,
the sign-in notice and the history clear button, ask for that fill at the call site.

No button carries a layout border at all now. The canvas gives every control `border: 0`, and the
only two borders it draws are on a panel and on a dashed placeholder. The 1px transparent border in
the vendored base rule widened every button by 2 pixels, which the secondary and danger variants
each worked around with a border width of zero and the welcome footer with a utility class, so the
border leaves the base rule and all three workarounds go with it.

The filled button takes `--inverse` and `--inverse-foreground`, the pair the app's own filled
controls already read. Its label took `--background`, the window ground, where the canvas draws
`#0F1419` under the dark themes and `#FFFFFF` under the light ones, which is what
`--inverse-foreground` already holds. The close action on the caught up card now measures 155.56 by
30 with `#0F1419` on `#E7E9EA`, the values the artboard draws.

Hover and press take `--control-hover`, a translucent overlay that reads on any
ground, where `--surface-muted` was all but invisible against the black panel;
the switch is 34 by 20 with a 16px thumb; the key cap is flat with a hairline ring; the palette
takes a sublabel, a badge, a row height, a slot beside its field, an active item callback and an
accent caret, and leaves filtering to its caller; it no longer focuses its own field, because
doing so beat the dialog's focus scope to it, so the scope never announced the mount and the
app never learned where to send the keyboard back. It builds the first screen of rows on the
open and the rest on the frame after, so the cost of opening follows what the reader can see
rather than how many commands exist, and it reports whether the reader held the platform
modifier when they ran a result, which is how the footer's second gesture reaches the app.
The key cap draws a whole shortcut in one cap when asked, which is how the design draws the
modifier and return together in that legend. The drawer is deleted: its one caller, the
filtered posts panel, now uses the dialog primitive directly, as the shortcuts sheet does. The alert is deleted too:
the notices draw their own designed shapes and nothing else used it.

## Consequences

The design's palette, scale, radii, motion and fonts are the only visual values
in the app, and every screen that follows reads them without choosing its own.

Screens are smaller: they state a title and hand over their tabs and actions
instead of laying out a header. Moving a screen's header into the bar is a
mechanical change, which the screens that follow this one can each make alone.

Window widths down to 440 points shrink and truncate what the bar holds rather
than wrapping it onto a second line, which is what the artboard at that width
does when it is simply re-rendered.
