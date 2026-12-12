# Navigation

## Status

Accepted

## Context

Basalt reads many surfaces of the site: home with its two tabs, profiles, a post with its
replies, search, notifications, bookmarks and lists. The hidden page shows one of them at a time,
and the site fetches a section through its API only when it navigates to it inside the page; a
full page load often brings the first page embedded, so nothing is captured. The interface must
move the hidden page, but a value that comes from outside (a handle, a query) must never become
the text of a script.

## Decision

- `Surface` in the model names every surface. The interface maps its route to a surface and
  sends `open(surface)`; the engine shows that surface's cached feed at once (or a loading one)
  and moves the hidden page.
- The contract turns a surface into a `Navigation`: either a path inside the site or the
  position of a home tab, which has no address. It builds the path from validated values only:
  a handle matches `[A-Za-z0-9_]{1,15}`, an identifier is 1 to 20 digits, and a query is trimmed,
  must not be empty and is URL-encoded. Anything else is refused and the surface ends up empty.
- The contract also provides the navigator, a constant script that is a function of one
  parameter. The engine runs `(navigator)(parameter);` where the parameter is the navigation
  encoded with `serde_json::to_string`. JSON is a subset of the script's literal syntax, so the
  parameter can only ever be data; the validation above makes the path safe for the site as
  well. The hook is built the same way: a constant function of the list of operations to watch.
- The navigator pushes the path into the page's history and announces it with a `popstate`
  event, so the site navigates and fetches through its API. For a home tab it goes to the home
  path and clicks the tab that has no address, retrying for a few seconds while it renders.
- The engine navigates only while signed in, and again whenever the session becomes signed in.
  A surface that brings no page within eight seconds is shown as ready and empty.
- Each captured response names its surface. Pages go to that surface's feed in a cache of the
  eight most recent surfaces; only the current surface reaches the snapshot, along with the
  cached feeds of the surfaces the interface keeps on screen (see `arrangements.md`).
- A profile is several surfaces, one per tab, that share one header. The header operation answers
  with the handle and the profile; the engine files that header under the handle, so any tab of
  that handle reads it, and reads it before the page that made it current. A timeline operation
  names the user by identifier and never by handle in its response, so the contract files it
  under an empty handle and the engine keeps the handle of the profile it opened, giving the page
  to that surface. A header that carries a handle keeps it, so a page for another profile is
  never mistaken for the open one.
- The reader's own profile has no handle in the app until the page says who it is. The hook
  reads `viewerScreenName` once and hands it over through the capture command under a fixed
  address the contract recognizes; the engine keeps it and sends it as `viewer` in the snapshot,
  and the interface maps the profile destination to that handle.
- While a session exists, any page of the site other than the sign in pages counts as signed in.

## Consequences

- Adding a surface means a reader for its operations in the contract and an entry in the one
  list of operations; the hook, the cache and the interface need no change.
- Going back to a recent surface is instant and the page catches up in the background.
- A page the site serves from its own memory, without a request, leaves the cached feed as it
  was.
