# Fonts

## Status

Accepted.

## Context

Readers asked for more than four font presets: they want any font installed on their Mac, for
post text and, separately, for code. The list of installed families is platform knowledge and
which fonts are offered and kept is a rule, so both belong in the core. Changing a font must not
re-render the feed, and listing fonts must not slow the launch.

## Decision

- `crates/engine/src/font` reads the visible families through CoreText,
  `CTFontManagerCopyAvailableFontFamilyNames`, behind a `FontLibrary` trait so tests use a double.
  The list is sorted without case, deduped and cached for the life of the process. Other
  platforms get an empty list.
- The bindings come from `objc2-core-text` and `objc2-core-foundation`, already in the lockfile
  through Tauri, rather than `font-kit` or `core-text`, which would add new crates.
- The catalog has a group for body text and one for code. Each starts with a curated set: the
  built in system, New York, rounded and mono fonts, always offered, then named families such as
  Charter or Menlo, offered only when installed. Every other installed family follows.
- Preferences keep `font` and a new `codeFont`, defaulting to `system` and `mono`. At launch, a
  background thread warms the list and sets a font whose family is gone back to its default.
  With an empty list nothing is reset, because a missing family cannot be told from an unknown one.
- The interface turns the identifier into a CSS family, a built in token or the quoted family
  with the system fallback, and sets `--font-body` and `--font-code` on the root. Rows read the
  variables, so a font change re-renders only the settings.
- The browser preview has no installed list, so its catalog is the curated set alone, as the
  core would give with only the curated families installed.

## Consequences

- The first read took 30 to 42 ms for 189 families on a recent Mac, off the main thread; later
  reads take under a microsecond. A font installed while Basalt runs shows after a relaunch.
- Families that CoreText hides, such as New York and SF Mono, are reached through the built in
  entries only.
- In a render count of the preview, choosing a font or a text size rendered no feed component.
