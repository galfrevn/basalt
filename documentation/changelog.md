# Changelog

## Unreleased

- sign in on the site's own page, with the session kept between launches
- a single-column home timeline in the layout readers already know, with photos, video, reposts,
  quotes and counts, loading more at the end
- long posts fold behind show more, counts read as 1.2K, 15K and 2.1M, and each count tints in
  its own tone on hover
- a slop filter for ads, engagement bait and a word list, with a panel that shows each reason
- light and dark themes on a translucent window with an integrated title bar
- a calmer shell: round title bar controls with tooltips, a sign in screen with the basalt mark,
  a quiet delayed spinner at startup, card-shaped loading placeholders and a floating error alert
- keyboard shortcuts: `j`, `k`, `Enter`, `t`, `f` and `?`
- voiceover labels for posts, counts and controls, and reduce motion respected everywhere
- a typescript plugin sdk for commands, themes and filter words, with key chords such as
  `mod+k`, reported key conflicts and failing plugins kept apart from the rest
- repository tooling and checks
- a layout of our own: a navigation sidebar that folds into an icon rail, a centered reading
  column with a header for each screen and a back button for nested ones, and an optional
  context panel; the sidebar, column width, density and panel are remembered in settings, and
  `1` to `6`, `[`, `]`, `Command [` and `Command ,` reach them from the keyboard
- the timeline mounts only the posts near the screen, so scrolling, `j` held down and new pages
  stay smooth on long feeds, and a post re-renders only when its own data changes
- the timeline reads the site's current response format, so posts appear again and later pages
  continue the feed instead of replacing it
- home has for you and following tabs, switched from the app with `<` and `>`; names, avatars,
  mentions and posts open inside the app, the browser stays one `o` away, and the last eight
  feeds are kept so going back is instant
- home tells you when newer posts have arrived while you read further down: a floating
  `N new posts` pill with their avatars waits at the top of the column, and clicking it or
  pressing `.` returns you to the top without losing your place
- each home tab keeps its own scroll position and selection, and the hidden site is asked for
  newer posts while home is on screen so the pill stays current
- the new posts notice survives filtering and stays visible until the reader reaches the top;
  background refresh no longer interrupts loading more posts
