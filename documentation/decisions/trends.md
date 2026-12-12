# Trends

## Status

Accepted.

## Context

The search destination shows a trending list before the reader has typed a query. The site
requests its sidebar trends on most pages, so the trends arrive without the reader opening a
surface, and they belong to no feed.

## Decision

A `Capture` carries `trends: Vec<Trend>` next to its page. The engine keeps the most recent
trends in its state and exposes them on every `Snapshot`. A trend capture has an empty page, so
the engine records the trends and leaves the feeds alone.

## Consequences

Trends arrive from any page that requests them and survive a surface change; a capture with
trends never disturbs the cached feed; the interface reads one field from the snapshot.
