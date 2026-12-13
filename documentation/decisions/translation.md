# Inline translation

## Status

Accepted.

## Context

The assistant already answers a translate task, and its answer streams into the panel. Reading a
post in another language in the panel costs the reader the column: the sheet covers the feed, the
answer is lost when it closes, and nothing on the card says the post was ever translated.

The panel keeps its state in the interface, and its helper holds one stop signal, so a second run
cancels the first.

## Decision

The engine keeps, per post, what the reader asked for: translating, the translated text with the
language it came from, the original while the reader turns it back, or that it did not arrive. The
snapshot carries them, so the card draws state it is given and decides nothing.

One intent carries every step. The first call starts a run, a later one turns the card between the
translation and the original, and a call on a post already in the reading language does nothing.
A menu item, a shortcut and the link under the text can all call the same thing.

The run takes its own stop signal rather than the panel's single slot, and the text is kept until
the run ends instead of being published chunk by chunk, which keeps one translation from
cancelling a panel answer and keeps the column from reflowing on every token.

## Consequences

A translation lives as long as the app runs and is not written to disk, so it is gone after a
restart. Nothing cancels a running translation; it ends when the provider answers or gives up.
The reading language is the one the assistant settings name, so changing it changes which posts
offer a translation.
