# Following the display's refresh rate

## Status

Accepted.

## Context

WebKit draws a page near 60 frames per second by default, through the preference
`PreferPageRenderingUpdatesNear60FPSEnabled`. On a 120 Hz display the interface
therefore ran at exactly 60, measured in the native app with the development
profile run: a 16.7 ms median interval and half of all frames past it while
scrolling Home. The product asks for 120 frames per second, and no public API,
Info.plist key, entitlement or user default reaches the preferences of an
embedded webview.

## Decision

When the interface webview and the menu bar popover are created, the app turns
that one feature off through the private `+[WKPreferences _features]` and
`-[WKPreferences _setEnabled:forFeature:]`. It checks that both selectors exist
and that the feature is listed before calling anything, so on a system without
them the page keeps WebKit's default rate. The hidden site webview is left
alone: it is never drawn.

## Consequences

The same profile run reads 125 Hz, and Home scrolls at an 8 ms median with no
frame past 16.7 ms. The app uses a private WebKit interface, which an App Store
review would refuse; the app is not distributed there. A future WebKit may drop
the feature or the selectors, in which case the check fails, the log says
`is_lifted=false`, and the app runs at 60 again without breaking.
