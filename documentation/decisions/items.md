# Feed items and headers

## Status

Accepted.

## Context

Feeds need to carry several kinds of items, thread connections, and surface headers.

## Decision

Use tagged entries with shared identifiers, optional post lines, and a separately cached header for each surface. A line says whether a connector joins the row above or below, whether the row is the focal post,
and where the row sits in the reply tree of an open post; [conversation.md](conversation.md)
describes how the engine computes it.

## Consequences

Consumers narrow entries by kind, filtering applies only to posts, and later pages retain the last header.
