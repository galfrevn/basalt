# How many posts are saved

## Status

Accepted.

## Context

The bookmarks artboard puts a count beside the title. The site sends no total
for the collection: a bookmarks response carries a page of posts and a cursor,
and its last page carries a cursor too, with no posts behind it. Nothing in a
single response says how large the collection is.

A count that is wrong is worse than no count. A reader who sees a number beside
the title reads it as the size of their collection, so it has to be the size of
their collection, not the size of what has been read so far.

## Decision

The count is known only when the engine holds the whole collection. A feed's
store records that it is whole when a page arrives with no further cursor, or
when a page requested for the bottom cursor adds no post the store did not
already hold, which is what the end of the collection looks like in practice.
Any later page that does add posts and does carry a cursor takes the mark away
again, so a hiccup cannot leave a stale count behind.

With the collection whole, the count is the number of its posts that are still
saved. A post read from the bookmarks collection is saved by definition, so the
contract marks it as saved when it reads the page rather than trusting the
response to carry the flag. Removing a bookmark clears that flag and lowers the
count by one; saving the post again raises it back.

The snapshot carries the count as a field that is absent until it is exact. The
title bar renders it when it is there and nothing when it is not, so the screen
has no rule of its own to get wrong.

## Consequences

The count appears only after the reader has reached the end of their bookmarks,
which for a large collection means after several pages. Until then the title bar
reads as it did before.

The mark a feed carries when it is whole is a property of every feed, not only
bookmarks. Nothing else reads it yet. When another screen needs an exact total,
or when the app wants to stop asking for a page that cannot exist, the mark is
already there.
