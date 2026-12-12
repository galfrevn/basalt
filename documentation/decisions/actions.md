# Actions on a post

## Status

Accepted.

## Context

Readers want to like, repost, bookmark and reply without leaving Basalt. Basalt has no API key
and must keep looking like a normal browser tab: it never sends a request of its own. The page
that already runs in the hidden webview, with the reader's session, can do every one of these
things with its own buttons, and its own scripts send the requests.

## Decision

- The model has an `Action` (`like`, `unlike`, `repost`, `undoRepost`, `bookmark`,
  `removeBookmark`, each with the post identifier, and `reply` with its text). A post carries
  the reader's own state: `isLiked`, `isReposted` and `isBookmarked`. The contract reads them
  from the post's `perspective` fields, which the current responses use, and from the older
  `legacy` fields when those are present.
- The interface sends an action through the `act` command, which only the interface webview may
  call. The site webview can still only call `capture`, so nothing the page sends starts an
  action. Like, repost and bookmark are toggles: the interface asks for the opposite of what the
  post shows.
- The engine changes the post at once in every cached feed (flag and count), marks it pending and
  queues the action. The interface only draws what the snapshot says: the card is filled and
  counted from the first frame, with no dimming. Applying a change sets the flag to the wanted
  value and moves the count only when the flag changes, so it can run any number of times.
- The ledger in `crates/engine/src/action/ledger.rs` keeps the reader's wish for each facet of a
  post (liked, reposted, bookmarked) and re-applies it to every page that arrives. A wish stays
  while it is queued or running, and after its confirmation it is kept for two more minutes, or
  until a page arrives that already agrees with it. So a page the site cached before the click,
  captured during the action or right after it, never flips the card back.
- A gesture for the state the card already shows is ignored. The opposite gesture while the first
  is still queued withdraws it, and nothing is sent. The opposite gesture while it runs is shown
  at once and queued as the undo; if the first then fails, both are dropped without a notice,
  since the post already shows what the reader last asked for. Like, repost and bookmark on one
  post are separate facets and may be pending together.
- Actions run one at a time, because they share one hidden page. For each one, the engine runs
  the contract's `act.js` with the action as its one JSON parameter. The script opens
  `/i/web/status/<id>` through the page's own client-side navigation, waits for the article whose
  time link points at the post, and presses the site's controls by their `data-testid`. For a
  reply it opens the composer, inserts the text into the editor as typed input and presses the
  send button. Each wait is bounded (five seconds) and gives up quietly. When the queue is empty
  the engine takes the hidden page back to the surface the reader is on.
- The hook also watches the seven mutations those buttons send, listed in
  `crates/contract/src/mutation.rs`. `Site::confirm` reads their answers into a
  `Confirmation`: which action succeeded or failed for which post, and for a reply the new post. A success settles the running action; a success that
  arrives after the action was given up still marks the post, because it is what the site did.
  A failure, or no confirmation within twenty seconds, reverts the post and leaves a short
  `notice` in the snapshot, such as "Could not like this post", without any post text.
- A sent reply shows at once under its parent in the open conversation, as a draft written by
  the reader. The snapshot lists it in `outgoing` as `sending`; the card shows "Sending…" in place
  of its actions and cannot be opened. A confirmed reply takes the draft's place under its parent
  in every cached conversation that holds the parent, and the parent's reply count goes up by
  one. A reply that fails stays as `failed`, "Not sent", with a notice, until the two minute hold
  ends.
- The home refresh does not scroll the hidden page while actions are queued.

## Consequences

- Basalt still never calls the site's API; to the site an action looks like a click in a tab.
- Each action moves the hidden page to the post and back, so it takes about as long as opening
  the post on the site, and a load more started during an action may give up once.
- When the site changes its buttons, its mutation names or its answers, only `act.js`,
  `crates/contract` and the fixtures under `fixtures/actions/` change.
- If the post is already in the wanted state on the site, the script finds no button to press,
  no confirmation comes, and the post is reverted after the wait with a notice.
- For two minutes after a confirmed action, a change made to the same post elsewhere (on the
  site in a browser) is hidden by the kept wish unless a page arrives that agrees with it.
- A reply longer than 280 characters, or empty, is not accepted. The count is of characters, not
  the site's weighted count, so a reply full of links may still be refused by the site.
