# Notices

## Status

Accepted.

## Context

Four things used to tell the reader that something happened, each with its own shape: the engine's
`Notice`, the shell's failure alert, a "Copied" pill and the pending-key chip. The design canvas draws
them as one family of pills, and adds an "Undo" next to a post the reader has just hidden.

The engine raises a `Notice` only when an action it sent came back refused, so a notice is always a
failure and never needs a kind. An undo, on the other hand, has to carry an intent, which a `Notice`
cannot.

## Decision

One chip vocabulary in `ui/src/shell/toast.tsx` covers every notice, in the feed and over the window.
The engine's notice and a failure the app itself raises both read as the same alert chip, with the
same invitation to try again.

The hidden post the reader may still take back lives in a `justHidden` store on the host, set by the
same call that hides it and cleared by the one that shows it again. The undo button calls that second
one, so the engine stays the only place that decides what is hidden. The plugin SDK gains nothing: a
plugin that hides a post gets the undo for free.

## Consequences

A notice can no longer say something that is not a failure. When the engine needs one, it carries a
kind and the chip picks a tone from it.

Two notices can be on screen at once, so they stack above the reading column instead of replacing one
another.
