# Links

## Status

Accepted.

## Context

Many posts point to an article on another site. Opening it in the browser leaves the app, and the
page arrives with its own scripts, trackers and layout. Reading it inside the app means fetching
a page nobody has vetted, from an address taken from a post, and showing what it contains without
giving that page any way to run code or reach the reader's machine.

## Decision

The `crates/article` crate fetches and reads a linked page in the core. It starts only from a
gesture of the reader: `Shift O` on the selected post, Read here on a link card, or Option-click
on a link. Nothing the page or a snapshot sends can start a fetch.

- The fetch is one GET with a generic browser user agent, no cookies, no proxy, a 15 second
  limit and at most 5 MB of body. Redirects are followed by hand, at most five, and each target is
  checked again. Only `http` and `https` addresses without credentials are accepted, and hosts
  that name or resolve to a loopback, private, link-local or otherwise non-public address are
  refused, so a post cannot point the app at the reader's own network.
- The readable part of the page is found by `dom_smoothie`, a port of the readability algorithm
  browsers use for their reader views. Its `dom_query` and `html5ever` parser were already in the
  build through the app framework. A compact heuristic of our own would miss the cases that port
  has been tuned for over years.
- The core turns the result into a typed `Article`: paragraphs, headings, lists, quotes, code and
  figures, with text, emphasis, code and links inside them. The conversion keeps only what it
  knows. Scripts, frames, forms, embedded objects and styles are dropped, links keep only `http`
  and `https` targets, and images keep only `https` sources. The interface never receives markup.
- The sixteen most recently read articles stay in memory, so going back to one does not fetch it
  again. Nothing is written to disk.
- `ureq` with the system TLS makes the request on a blocking thread, outside the interface's
  thread, and the screen that shows the article loads the first time it is used.

## Consequences

Reading a link reveals the reader's network address to the linked site, exactly as opening the
link in a browser would, and only after the reader asks for it. The site does not receive the
reader's cookies for it, so pages behind a sign-in or a paywall show what a signed-out visitor
sees or fail to read; the screen then offers the browser. Pages that build their text with
scripts, pages larger than 5 MB and documents that are not HTML cannot be read. Text that is not
UTF-8 is read with replacement characters.
