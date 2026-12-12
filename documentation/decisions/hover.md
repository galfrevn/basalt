# Hover cards

## Status

Accepted.

## Context

Pointing at an author, a mention or a link should show who or where it is without opening a page.
A feed mounts dozens of rows and must hold 120 frames per second while scrolling, so a popover or
tooltip per row, with its own state and listeners, would re-render rows and add work to every
mounted one. The hidden site must never navigate for a hover, and the interface decides nothing
about what is known of a person.

## Decision

- Anchors carry only static data attributes: `data-hover-handle` on author names, avatars and
  mentions, `data-hover-link` on links. Rows hold no hover state and no hover listeners.
- One controller in the interface host listens on the window: pointer over and out, focus in and
  out, a captured Escape, pointer down, scroll and blur. A small state machine (idle, waiting,
  shown, leaving) keeps one timer for the open delay and the grace period, both read once from the
  `--duration-hover-open` and `--duration-hover-grace` tokens. Moving within the same anchor does no
  work, and scrolling only closes.
- The engine answers a `portrait` lookup by handle over what it has cached: a visited profile
  first, then a person from search, then any author of a cached post, quote, repost or
  notification. It returns nothing for a handle it has not seen, and the card then shows only the
  handle. The lookup reads state and never touches the hidden site.
- One floating layer, portaled to the body, is loaded the first time the pointer or focus reaches
  an anchor and renders the card at a position computed once from the anchor rectangle: below the
  anchor in the upper half of the window, above it in the lower half, clamped to the window in CSS.
  It fades in with opacity only, which Reduce Motion turns into an instant change.
- The card is a tooltip: it describes its anchor through `aria-describedby`, holds nothing to
  focus, and never takes focus. Escape closes it. Keyboard focus opens it only when the focus is
  visible, so a click does not.
- The model carries no link preview data yet, so a link card shows the domain and full address.

## Consequences

Scrolling with the plugin on renders the same components as with it off. The first card waits for
its chunk once, during the open delay. A front end that is not this one would rebuild the
controller, but not the rule of what is known about a person.
