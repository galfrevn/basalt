# Menu bar

## Status

Accepted.

## Context

The app only existed while its window was open. Closing the window ended the session, the hidden
site window with it, so nothing arrived until the reader opened the app again and waited for the
first fetch. A reader who spends hours a day in the feed wants the opposite: the app out of the
way most of the time, still collecting, and one gesture away.

A status item in the menu bar is that gesture, but it carries a second question. Everything it
draws, the three newest notifications, the posts waiting at home, how much the reader missed,
is state the engine already publishes to the window. Drawing it from a second source, or letting
a second interface decide what counts as new, would put the two out of step the moment they
disagree.

The popover also has no window of its own to sit in. Its size is not a layout the reader can
change: it is the sum of the rows it shows, and something has to know that sum before the window
exists, on whichever screen the menu bar is on.

## Decision

- `Tray` lives in `basalt-model` and in the snapshot, beside the rest of the published state: the
  three newest notifications, the number of posts waiting above where the reader stopped, how many
  posts they missed, and the moment a pause ends. The engine fills it from the feeds it already
  holds, and the popover renders it. The window and the popover therefore read the same values.
- The count on the status item is a rule in `basalt-engine`: nothing while the updates are paused
  or when no notification is unread, the number up to ninety-nine, `99+` above that. The app layer
  only draws what the engine hands it, and only when it changes.
- The popover's size is a rule too. `Popover::height` adds up the rows the panel shows, and
  `Popover::place` centres the panel under the status item and keeps it inside the screen. The app
  passes the item's rectangle and the screen's bounds, both converted to logical pixels, and sets
  the window to what comes back. The panel is drawn with the same measurements as tokens, so the
  two agree by construction, and the popover holds the default text size: a menu does not grow
  with the reading column.
- Refreshing runs on two cadences, named in `basalt-engine`: twenty seconds while the window is
  visible, five minutes while it is not. It never runs while the reader has paused the updates,
  and the pause lasts an hour from the gesture that began it.
- Closing the window hides it. Quitting stays an explicit gesture: the row in the popover, or the
  key the window names. Opening from the dock brings the window back.
- The popover is a webview window of its own with a capability of its own. It may listen for
  updates, read the snapshot, open a screen, pause or resume the updates and quit, and nothing
  else. It cannot act on a post, sign in or change a setting.
- A system-wide shortcut, option and space, opens the window from anywhere. It is registered in
  Rust through `tauri-plugin-global-shortcut`, which grants no permission to any page.

## Consequences

- The app keeps a hidden window alive after the reader closes the visible one, so it keeps a site
  session and a webview in memory until they quit. The five-minute cadence is what keeps that
  cheap.
- A reader who expects closing the window to end the app has to learn otherwise. The popover says
  so by carrying the quit row.
- The popover's height is computed from row counts, so a change to the panel's spacing has to
  change the constants beside the rule, and the tests that name the heights will say so.
- The shortcut is taken from the system while the app runs. Option and space is free of the app's
  own keys, but another application may already claim it, and nothing here can tell.
