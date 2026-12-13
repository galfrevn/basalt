# Filters the reader controls

## Status

Accepted.

## Context

The filters used to be fixed: three rules that always ran, a word list the reader could neither
see nor change, and muted handles with no record of when they were muted. Settings needed a
section that shows what each rule hid this week and lets the reader switch any of them, and
onboarding needed to say what the rules would have hidden in the reader's last two hundred posts.
Three further rules were proposed, two of which only make sense in some places: emoji only replies
under an open post, young accounts in replies and search.

## Decision

`FilterSettings` in the preferences holds the enabled rules and the reader's word list. The three
fixed rules start on, the three proposals start off, and the word list starts from the words the
engine used to apply out of sight, so they are visible and removable. The engine's `Rules` read
both and nothing else; no rule list is hard coded any more.

A rule is bound to a `Place` derived from the surface: a feed, a conversation or a search. The
place travels with every judgment and is part of the key under which a verdict is remembered, so
the same post can be hidden in a conversation and shown in a feed.

Counting happens once, where a post first arrives, and lands in a small file of day buckets next
to the history. Seven days are kept. Counting at arrival rather than at each snapshot keeps the
snapshot free of writes and counts each post once however often it is drawn.

The repeated post rule needs memory of the day. The engine remembers the normalized text of every
arriving post against the entry that owned it first, so the first copy stays and later ones go,
whatever order a snapshot judges them in. The memory is in process only and clears at midnight.

The young account rule needs to know when an author joined, which the model did not carry.
`Author.joined_at` holds it, read from the user core of the response, and an author without it is
never young.

## Consequences

The reader sees and controls every rule, and the counts survive a restart. A post's verdict now
depends on where it is read, so any caller that judges an entry states its place. A capture does a
little more work: one pass over the arriving entries, whose verdicts the snapshot then reuses. The
word list is the reader's alone; plugins keep contributing words under their own source.
Preferences written before this change keep their muted handles, which become accounts without a
date.
