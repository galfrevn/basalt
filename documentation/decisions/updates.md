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
2,884,918 bytes, the last ones 239 kB each. Two changes in the same frame were sent as two
snapshots. The filter also ran every rule on every entry for every snapshot, and normalized every
phrase again for every entry.

## Decision

- The engine keeps the last snapshot it published and a revision. After a change it builds the next
  snapshot, compares it field by field with the published one, and sends an `Update` with the
  revision it applies to, the new revision and only the fields that changed. A changed feed carries
  its status, the order of entry identifiers only when the order changed, only the entries that are
  new or differ, and the filtered list only when it changed. Nothing is sent when nothing changed.
- The shown feed and each kept feed of a column or the reading pane are compared with the feed the
  published snapshot holds for the same surface, shown or kept, and with an empty feed when it
  holds none; the interface applies them onto the same base. Switching the focus between two
  columns of 60 entries sends 245 bytes instead of 55,925.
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
- A field added to the snapshot cannot be left out of updates by accident. The outbox destructures
  the snapshot and the feed without a rest pattern, so a new field does not compile until it is
  compared, and the interface ends its switch over changes with a `never` check. A test drives the
  engine through resume, sign in, pages, the digest, a failed action, a hidden post, a return to a
  feed, folding a conversation and the assistant settings; after every step the updates applied to
  the last published snapshot must equal a fresh one, and the fields that changed must cover every
  key the snapshot serializes.

## Consequences

In the scenario above the interface receives 20 updates totaling 319,304 bytes instead of 2,884,918
(89 percent less). A loading state goes from the whole feed, 25 to 240 kB, to 127 bytes; a repeated
capture sends nothing; a position report sends 1,026 bytes, mostly the preferences that hold the
seen marker. Evaluating the event script and applying it, measured in JavaScriptCore through Bun as
the fastest of 30 runs on the same scenario before the history and font preferences were added,
falls from 7.15 ms to 0.67 ms over the scenario, and the most expensive single event from 0.63 ms
to 0.08 ms.

In a release build, as the fastest of 40 runs over a feed of 200 entries (192 shown, 8 filtered),
building the snapshot takes 98 microseconds instead of 394 without the verdict cache, and an
appended page filters only its own entries. Serializing the whole snapshot takes 143 microseconds;
the delivery thread instead compares and serializes the update for an appended page in 119
microseconds, 29,412 bytes, and for a loading state in 77 microseconds, 127 bytes. The engine's own
work for an appended page therefore falls from 537 to 217 microseconds. Reading one timeline
response of 168 entries and 1.37 MB takes 3.84 ms at best and 3.97 ms at the median of 60 rounds
(`cargo bench -p basalt-contract`). These ran while other builds shared the machine.

The engine pays for a deep comparison of the feed on its delivery thread, off the interface thread
and at most once per frame. A change made right after another one reaches the interface up to one
frame later. The cost of event delivery inside the native web view, and its frame timing while a
real session pages, remain to be verified in the app.
