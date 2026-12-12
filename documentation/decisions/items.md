# Feed items and headers

## Status

Accepted.

## Context

Feeds need to carry several kinds of items, thread connections, and surface headers.

## Decision

Use tagged entries with shared identifiers, optional post lines, and a separately cached header for each surface. A line has three booleans: `has_line_above`, `has_line_below`, and `is_focal`.

## Consequences

Consumers narrow entries by kind, filtering applies only to posts, and later pages retain the last header.
