# The first run

## Status

Accepted.

## Context

A reader who opens Basalt for the first time lands on a feed that looks like every other client
until they find the theme switch, the filters and the keys. The three things that make Basalt
worth keeping are the ones a new reader is least likely to discover on their own, and each of
them is a preference the app already stores.

## Decision

- `Preferences` carries `is_onboarded`. `Default` leaves it false, so a fresh install is shown
  the first run; the serde default is true, so a preferences file written before this field
  existed is read as already onboarded and no current reader is sent back through it.
- The engine owns the change: `finish_onboarding` writes the field through the same preferences
  file as every other setting, and the app exposes it as the `finish_onboarding` command. The
  interface only reads `isOnboarded` from the snapshot and decides which of the two mains to
  draw.
- The flow is three steps in one panel, between sign-in and the feed. Each step changes real
  settings as it is used: the theme and accent are applied to the running app, the switches write
  the filter rules, and the keys are the reader's own bindings read from the command registry.
  Nothing is staged and applied at the end, so leaving at any point keeps what was chosen.
- Skipping finishes the first run. There is nothing to undo later, because every step wrote a
  setting the reader can change in Settings.
- The second step counts with the dry run that already exists (`filterPreview`), which reports
  what each fixed rule would hide in the posts the app has. The engine evaluates every rule
  regardless of which are enabled, so the interface adds up the counts of the chosen rules. A
  post that two rules match is counted once, under the first that matched.
- The practice step draws its own sample post and never calls an action: a post on the first
  screen of the app is not the reader's and liking it would be an action nobody asked for. The
  caps it lights come from the real bindings, so a reader who rebound them practices their own.
- While the first run is up, a key that is bound to a command is swallowed instead of running it,
  so practicing `l` does not like a post in the feed behind. Switching the theme is let through,
  because the first step invites it.

## Consequences

- The first run is shown once per preferences file. Deleting it, or starting with a new one,
  shows it again.
- The count in the second step is of the posts the app has loaded, not of the account's history,
  and it is zero until the first feed arrives.
- A reader who turns a rule off in the first step keeps a count attributed to it under a rule
  that also matched, so the sentence can read a little low for overlapping rules.
- The flow holds no state of its own, so closing the app in the middle starts it again at step
  one with everything already chosen still in place.
