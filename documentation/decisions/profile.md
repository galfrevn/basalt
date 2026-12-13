# Development profile run

## Status

Accepted.

## Context

The reading column is meant to hold 120 frames per second while scrolling and
switching. Nothing proved that on the machine the app actually runs on. The
browser preview measures a different engine, and reading frame times by hand
in a web inspector needs someone driving the mouse and the keyboard, which
changes what is being measured.

Measuring inside the app needs three things that pull against each other: real
frame times from the reader's own display, a fixed set of operations so two
runs can be compared, and nothing at all in a release build.

## Decision

A development-only profile run lives in `ui/src/profile`. It is gated twice:
`import.meta.env.DEV`, and `import.meta.env.BASALT_PROFILE`, a Vite define that
reads the `BASALT_PROFILE` environment variable when the dev server starts.
Both the native webview and the browser preview load the same dev server, so
one flag reaches both and neither needs its own mechanism. A production build
inlines the define as `false`, the dynamic import becomes dead code, and the
chunk is never emitted, which a grep over `ui/dist` confirms.

The flag deliberately does not come from the Rust side. A field in the model
would put a development concept in the types every layer shares, and a
development-only command would need a permission that the capability list
carries into release builds, where the command does not exist.

Results reach the application log through the log plugin, already permitted for
the interface webview, as one line per scenario: `profile scenario` followed by
compact JSON. They go to standard output and to the app log file, so a run can
be read without a web inspector and without a new command. Lines carry
operation names, counts and timings only.

The run waits for the first painted post, measures the display's refresh
interval over a quiet second, then measures each scenario on its own:
scrolling, moving the selection, switching tabs, the palette, settings, opening
a post, the media viewer, the theme, and the compact, focus and split layouts.
Every step goes through the app's own intents. Nothing that writes to the
account is included. Afterwards the reader's theme, layout, route, selection and
scroll position go back to what they were, and the run reports what it could
not restore instead of claiming success.

## Consequences

Frame intervals come from `requestAnimationFrame`. Long tasks are recorded when
the webview supports the Long Tasks API and reported as unobserved when it does
not, which is the case in WebKit: `PerformanceEntry::Type` has no long task
member, so the frame gaps are the only signal there.

WebKit caps page rendering updates near 60 frames per second by default. The
preference is `PreferPageRenderingUpdatesNear60FPSEnabled`, on by default on
every port but one, so a 120 Hz display yields exactly 60. The only way to lift
it is a private selector on `WKPreferences`, which the app now calls; see
`framerate.md`. The run still reports the measured refresh interval and whether it is a high
refresh rate, so a 60 Hz reading is recognised as the cap rather than mistaken
for a slow interface.

A run moves through about thirty seconds of operations and writes layout
preferences as it goes, so it is for a development build and an idle machine,
never something a reader meets.
