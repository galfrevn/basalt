# Updates

## Status

Accepted.

## Context

The engine sent the interface the whole `Snapshot` after every change: each feed status change,
each captured page, even one that changed nothing, and each position report that moved the seen
marker. Tauri delivers an event by evaluating a script with the payload written into it, so the
interface thread parsed the whole feed and then walked all of it to keep the identity of the posts
that did not change. In a scenario of a first page and nine more pages of 20 posts, each with its
loading state, then a repeated capture and a position report, the engine sent 21 snapshots totaling
2,875,744 bytes, the last ones 239 kB each. Two changes in the same frame were sent as two
snapshots. The filter also ran every rule on every entry for every snapshot, and normalized every
phrase again for every entry.

## Decision

- The engine keeps the last snapshot it published and a revision. After a change it builds the next
  snapshot, compares it field by field with the published one, and sends an `Update` with the
  revision it applies to, the new revision and only the fields that changed. A changed feed carries
  its status, the order of entry identifiers only when the order changed, only the entries that are
  new or differ, and the filtered list only when it changed. Nothing is sent when nothing changed.
- A change asks a delivery thread to send. After a quiet frame the thread sends at once; otherwise
  it waits until 8.3 ms have passed since the last delivery, so the interface receives at most one
  update per frame and changes made within a frame arrive together.
- The `snapshot` command returns the published snapshot with its revision. The interface applies an
  update only when it applies to the revision it holds, ignores an older one, and asks for the whole
  snapshot again when one is missing. Updates that arrive before the first snapshot are kept and
  applied after it. Unchanged entries keep their identity, so the reconciliation that follows stops
  at the first identical reference.
- The filter remembers the verdict for each entry by identifier until a rule changes: words, hidden
  posts or muted accounts. Phrases are normalized once when the rules change.

## Consequences

In the scenario above the interface receives 20 updates totaling 318,878 bytes instead of 2,875,744
(89 percent less). A loading state goes from the whole feed, 24 to 239 kB, to 127 bytes; a repeated
capture sends nothing; a position report sends 600 bytes. Evaluating the event script and applying
it, measured in JavaScriptCore through Bun as the fastest of 30 runs, falls from 7.15 ms to 0.67 ms
over the scenario, and the most expensive single event from 0.63 ms to 0.08 ms. Building a snapshot
of 200 entries takes 0.20 ms instead of 1.43 ms once their verdicts are known, and an appended page
filters only its own entries. These Rust timings are the fastest of 40 runs on a machine under
heavy load from other builds.

The engine pays for a deep comparison of the feed on its delivery thread, off the interface thread
and at most once per frame. A change made right after another one reaches the interface up to one
frame later. The cost of event delivery inside the native web view, and its frame timing while a
real session pages, remain to be verified in the app.
