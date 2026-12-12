# Link previews

## Status

Accepted.

## Context

A post that links to a page arrives with the site's card for it: a name such as `summary` or
`summary_large_image`, the short link, and key value pairs for the title, description, domain and
several sizes of each image. Showing only the domain and address left the most common kind of post
looking bare next to the site, and the short link is a redirect the reader never chose.

## Decision

- The contract turns a card into a typed `Preview` on the post: the target, the domain, the title,
  an optional description and an optional image. The target is the expanded address of the post's
  own link entity whose short link matches the card's `card_url`, from the post or its long form,
  and only `http` and `https` targets are kept. A card without a title, or whose link the post
  does not hold, gives no preview, and the post keeps its plain link row.
- The kind of image follows the card name: a large photo for `summary_large_image`, falling back to
  the thumbnail when the card has no photo, a thumbnail for `summary`, and none for players and
  unknown names, which show as a plain card. The interface renders the kind it receives.
- Card images carry sizes of their own, named by their dimensions, that photo sizes do not share,
  so the contract picks the variant from the card: the smallest photo at least 1040 pixels wide,
  twice the widest slot of the comfortable column, and the smallest thumbnail at least 224 pixels
  on its short side, twice the thumbnail token, or the largest offered when none covers it. Only
  `https` images are kept, and the image cache keeps card image addresses as they are.
- The preview is content of the post, like its media: it shows with the Links plugin off, which
  only removes Read here. The card is one link that opens the browser, Option-click reads it in
  the app, and `Shift O` reads the preview's target when the post has one.
- A large card has a fixed aspect ratio, `--aspect-preview`, so its height is known before the
  image arrives, and feeds estimate both kinds of card before they are measured.
- `Post.preview` defaults when missing, so the saved home feed and the local history written
  before it still load.

## Consequences

The trailing link stays in the post text, so exports and the filter see it as before, and a post
shows its domain twice. Polls, app cards and other unified cards show nothing new. Retina screens
are assumed when picking card image sizes, because the contract does not know the device. The
image names are verified only against synthetic fixtures; a real session confirms them.
