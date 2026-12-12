# What I missed

## Status

Accepted.

## Context

A reader who comes back after hours finds hundreds of new Home posts across two tabs, with the
ones that matter to them buried among routine posts. The app already remembers the newest post
seen on each tab, but that marker moves as soon as the reader scrolls, and the interface reports
the top row once when Home appears, so it cannot tell what arrived since the last visit. The
digest must rank without the network, follow rules the reader can change, and stay out of the
way of scrolling.

## Decision

- The preferences keep `caughtUpAt`, the creation time of the newest Home post the reader has
  seen on either tab. It moves only forward, when the seen marker moves, and is saved with the
  reading positions. At launch the engine freezes it as the start of the visit, so reading during
  the visit changes the next digest, not the current one. Without a saved time there was no last
  visit, and nothing is missed.
- Missed posts are the Home posts of both tabs newer than that time, not filtered, counted once
  per post and preferring the original over a repost. The snapshot carries their count only on
  Home, only when the plugin is enabled and only from twenty posts, so the interface shows the
  pill without deciding anything.
- Opening the digest ranks the missed posts once and keeps the chosen entry identifiers. Each
  snapshot shows the current copy of each one and drops those hidden or muted since, so likes and
  filters show at once while rows never move under the reader. A rule change ranks them again.
- A post scores the logarithm of its replies, reposts, quotes, likes and bookmarks, minus the
  logarithm of what its author usually gets across every cached post when weighting is on, plus
  1.5 for each followed topic it mentions as whole words, minus 1.5 for a repost or a reply when
  the reader lowers them. Ties go to the newer post, then to the post identifier, so the same
  posts give the same digest in any order. Each author keeps their best posts up to the limit,
  except the people the reader never wants to miss.
- Sections come in a fixed order: people never to miss, topics, the five most discussed (replies
  and quotes, relative to the author's usual when weighting is on), then links, media and the
  rest, each in score order. Empty sections are left out.
- The cache never evicts the two Home feeds, so the digest and the author's usual are built from
  what the reader already loaded, without asking the site for anything.
- The interface treats the digest as a destination: showing it opens it in the core and leaving
  it closes it, while a post opened from it keeps it open underneath. Plugins can mark Home as
  seen and register a `Summarizer`, a typed function from the digest to text, which a later
  plugin can use to write a summary at the top.

## Consequences

- Ranking 3000 generated posts in a release build, from the missed check through grouping and
  the shown copies, took 3.9 ms at the minimum of 51 runs (`cargo test -p basalt-engine
  --release --lib digest -- --ignored --nocapture`); the median was 37 ms on a machine with a
  load average near 100, so the minimum is the comparable figure. Preparing filter and topic
  phrases once instead of for every post, done for this, took the same minimum from 62 ms.
- The offer count runs the filter over the Home posts newer than the visit on every Home
  snapshot; older posts are skipped by a string comparison first.
- The digest covers only what was cached: a tab not opened during the visit, or posts beyond the
  pages loaded, are not included. Following is included only after it has been opened.
- Mark all as seen sets the time to the newest Home post and moves both tabs' seen marker, and
  their position when positions are remembered, to their first post, saving at once.
