# Basalt

Basalt is a calm, fast, native-feeling desktop reader for your social timeline. It runs the
site in a hidden webview with your own session and shows posts in its own interface. There are
no API keys or remote server: everything stays on your computer.

## Using it

Open the app and sign in on the site's own page; Basalt never sees your password, and the
session stays on your computer between launches. Home has a For you and a Following tab, and
reaching the end of any feed loads more. Inline and fenced code stays readable in a monospaced
surface, and code blocks have a copy button. When newer posts arrive while you read further down, a
pill at the top of the column says how many, and clicking it or pressing `.` takes you back to
them; newer posts never move what you are reading, even at the very top. Going back to a feed you
opened earlier in the session returns to the row you left. Names, avatars and mentions open the
profile, and a post opens with its replies, inside the app; going back is instant.

Home opens at once with the posts you were reading, at your reading position, while the site
connects in the background; a Catching up pill shows until the newest posts arrive, and they arrive
above you without moving what you are reading. Likes, reposts, bookmarks and replies made in that
moment are shown at once and carried out as soon as the session is ready.

Each Home tab remembers the first few rows at the top of the reading area and their offsets. On
reopening, Basalt returns to the first of them present in the posts it shows first, and stays at
the top when none is. Settings → Layout can turn this
off; it is on by default. A “You left off here” divider marks the newest post you had seen when
newer posts appear above it. This marker is remembered separately for each tab, even when position
restoration is off.

When many posts arrived on Home since your last visit, a What I missed pill appears next to the
title. It opens, as `g m` or the palette do, a digest of the posts from both tabs that are newer
than the newest one you had seen last time, without duplicates or anything the filter hides.
They are ranked by how much attention each got compared with what its author usually gets, and
grouped into people you never want to miss, topics you follow, most discussed, links, media and
the rest. Add a person from any post with Always show me this person, add or remove people and
topics at the top of the digest, and in Settings under the plugin cap how many posts each person
gets and count reposts or replies for less. Mark all as seen moves both Home tabs to their newest
post. The plugin can be turned off in Settings.

When an open post has a connected thread by its author, choose Read as article or press
`Shift U` to read it in a wider column. Escape returns to the conversation. Copy as Markdown
or `Command Shift C` copies the author thread, including links, code, media and quotes. Only
posts already loaded and not filtered are included. The Reader plugin can be turned off in Settings.

Replies in an open post nest under the post they answer, the author's own replies first. Thread
lines show which reply answers which, up to four levels deep; deeper replies, and replies the page
has not loaded, sit behind Continue this thread, which opens that reply as its own post. Press `h`
or the left arrow on a selected reply to fold its replies, again to go to its parent, and the right
arrow to show them again or step into the first one; `shift p` selects the parent post. The header
shows which reply sits at the top of the screen, how many there are and how long after the post it
came. The Conversation plugin can be turned off in Settings to show replies in the site's order.

Rest the pointer on an author's name or avatar, or on a mention, for half a second to see a card
with their avatar, name, handle, bio, location, counts and whether they follow you, and their
banner once you have visited their profile, as far as Basalt already knows them from the posts it
has loaded; tabbing to a name or mention does the same. A link shows its domain and full address. Moving into the card keeps it open, and Escape, a click or scrolling closes
it. Basalt never opens a page in the hidden site for a card. The Hover cards plugin can be turned off
in Settings.

Open a photo or press `v` on a selected post to view its media at full size. Use the arrows to
move between items, `z` or a double click to zoom, and drag, scroll or use the arrows to pan;
`0` returns to fit. A quiet backdrop and icon toolbar keep the photo in focus, with image and
link copying, the original address, dimensions and expandable alternative text. Image copying
falls back to the link when the image host does not permit copying.

The command palette can copy the loaded conversation as markdown. The JSON fields are described in
[export.md](export.md).

Developers can enable the Inspector plugin in Settings, then select a post and press `i` or choose
Inspect post. The context panel shows the core's JSON export and post facts; its copy controls copy
the export, identifiers or post address. The inspector follows selection and closes with `i` or Escape.
The browser preview uses invented sample data. Language is shown as unknown when unavailable.

A post that links to a web page shows the site's preview of it: a large card with its photo, or a
compact card with a thumbnail beside the title, description and domain. Clicking the card opens the
page in the browser.

When a selected post links to a web page, press `Shift O`, choose Read here on its link card or
Option-click the link to read the article inside the app, with its author, date and reading time.
Copy as Markdown copies it with its source, Escape returns to the feed, and Open in browser is
offered when the page cannot be read. Reading a link fetches only that page, directly from your
computer and without cookies, so the linked site sees your address as it would in a browser. The
Links plugin can be turned off in Settings; see [decisions/links.md](decisions/links.md).

The optional, off-by-default [local bridge](bridge.md) lets agents and scripts read already cached
posts without navigating the site or performing actions. The [MCP server](mcp.md) gives agents the
same reads as tools.

The optional, off-by-default Assistant explains the selected post with the post it replies to and
its quote (`a e`), summarizes the open conversation (`a s`), translates a post into your language
(`a t`) and sums up the home posts above the newest one you had seen (`a m`). Turn it on in
Settings, then choose a model server on this Mac or a remote provider with its model and key; the
key is kept only in the Keychain. Before the first remote request, the panel shows what will be
sent and where. Answers stream into the context panel; Escape stops them and Copy copies them. See
[decisions/assistant.md](decisions/assistant.md).

Long posts can be expanded in place with Show more. Each image is downloaded once, at the smallest
size the media host offers that covers its place on the screen, and kept in a disk cache of at
most 512 MB, so scrolling back or reopening the app shows it without another download. Other
screens are prepared after Home appears.

Under each post you can like, repost, bookmark and reply. The change shows at once and settles
when the site confirms it; if the site refuses or does not answer, the post goes back to how it
was and a short note at the bottom of the column says so. Reply opens a composer with the post
above it, a count of the characters left and `Command Enter` to send. Basalt never calls the
site's API for this: it opens the post in the hidden page and presses the site's own buttons,
only when you click or press a key.

The sidebar on the left leads to Home, Search, Notifications, Bookmarks, Lists, your Profile and
History, and folds into a rail of icons. The reading column sits right beside it and takes the rest
of the window, and a context panel can slide in over it from the right. Settings, at the foot of the
sidebar, choose among six themes and accent colors, a font for text and one for code, from a
suggested set or any font installed on your Mac, a text size on a slider, which optional plugins are
enabled, whether the sidebar is collapsed, a comfortable or wide column, a comfortable or compact
density and whether the context panel shows, and whether the reading position is restored; Basalt
remembers them between launches. If a chosen font is uninstalled, the next launch goes back to the
system font.

Three arrangements are offered under Layout in settings and in the command palette. Single is one
reading column. Split puts the feed on the left and a reading pane with the selected post and its
replies on the right; the pane follows `j` and `k`, `Enter` moves into it and `Escape` comes
back. Columns shows two or three surfaces side by side, such as a home tab, a list,
notifications, bookmarks, a search or a profile; `Control 1` to `Control 3` focus a column,
which then loads fresh posts, while the others show their last copy and say how old it is. The
palette adds the shown screen as a column or removes the focused one. Compact density shows each
post on one line; `Enter` or `Space` expands it in place.

Focus mode hides the sidebar and context panel, centers the reading column and keeps post actions
quiet until hovered or selected. Turn it on in Layout settings or with `z`; press `z` or Escape to
leave. Its optional plugin can be disabled in Settings.

History, under `7` or `g y`, lists the posts, profiles, searches and articles you opened, newest
first and grouped by day, for up to 500 visits. Type in its search box to find one by its words,
names or handles, and press `Enter` to open it again. It is kept only on your computer, it can be
paused or cleared from its screen, the command palette or Settings, and turning off its plugin
stops recording and hides it.

The command palette finds commands and destinations, searches for text, opens profiles by handle,
and switches themes. Recent commands appear first during the current session.
Press `?` to open the shortcuts sheet and type immediately to filter its commands; `Esc` closes it.

| Key                             | Action                                                     |
| ------------------------------- | ---------------------------------------------------------- |
| `j` / `k`                       | Next and previous post                                     |
| `Space` / `Shift Space`         | Page down or up                                            |
| `Enter`                         | Open the selected post                                     |
| `o`                             | Open the selected post in the browser                      |
| `Shift O`                       | Read the selected post's link inside the app               |
| `v`                             | Open the selected post's media                             |
| `i`                             | Toggle the developer inspector when enabled                |
| `a e` / `a t`                   | Explain or translate the selected post with the assistant  |
| `a s` / `a m`                   | Summarize the conversation or what you missed              |
| `c`                             | Copy the selected post link                                |
| `Shift c`                       | Copy the selected post as markdown                         |
| `Command Shift c`               | Copy the selected post as json, or the article as markdown |
| `l`                             | Like or unlike the selected post                           |
| `r`                             | Reply to the selected post                                 |
| `Shift R`                       | Repost or undo the repost                                  |
| `b`                             | Bookmark or remove the bookmark                            |
| `x` / `m`                       | Hide the selected post or mute its author locally          |
| `.` / `g g`                     | Go to the top of the current feed                          |
| `Shift G`                       | Go to the end and load more                                |
| `u`                             | Go to the newest posts on Home                             |
| `Shift U`                       | Read an available author thread as an article              |
| `/`                             | Search                                                     |
| `Command K` / `Command Shift P` | Open the command palette                                   |
| `<` / `>` or `p` / `n`          | Previous and next tab                                      |
| `1` to `7`                      | Go to Home, Search, Notifications, ...                     |
| `g h` / `g s` / `g n`           | Go to Home, Search or Notifications                        |
| `g b` / `g l` / `g p`           | Go to Bookmarks, Lists or Profile                          |
| `g y`                           | Go to History                                              |
| `g m`                           | Open what you missed on Home                               |
| `Command [` or Esc              | Go back; Esc also clears selection                         |
| `[` / `]`                       | Collapse the sidebar, show the context                     |
| `Control 1` to `Control 3`      | Focus a column in the columns arrangement                  |
| `Command ,`                     | Open the settings                                          |
| `t`                             | Switch between light and dark                              |
| `z` / `Esc`                     | Enter or leave focus mode                                  |
| `f`                             | Show what was filtered and why                             |
| `?`                             | Show and search the shortcuts                              |
| `Option Space`                  | Open the window from anywhere, even when it is closed      |

Basalt also lives in the menu bar. The status item carries how many notifications you have not
read, and its popover lists the three newest, the posts waiting at home and how much you missed,
with rows that open the right screen, pause the updates for an hour or quit. Closing the window
hides it: the feed keeps arriving in the background, more slowly than when you are reading, and
quitting is the row in the popover or `Command Q`. See [decisions/tray.md](decisions/tray.md).

Ads, engagement bait, a short word list, hidden posts and muted authors are filtered before they
reach the screen. Hidden posts and muted authors can be restored from the filtered panel and remain
saved across launches. The Quiet plugin provides their shortcuts and can be disabled. Plugins can
add their own words; see [plugins.md](plugins.md).

## Requirements

- macOS 14 or later
- Rust stable
- Bun

## Commands

- `bun install` installs the JavaScript dependencies
- `bun run dev` runs the app in development
- `bun run build` builds the interface and the crates
- `bun run lint` runs the naming, rules, formatting, linting and Rust checks
- `bun run format` formats every file
- `bun run test` runs the Rust and JavaScript tests
- `bun run generate` exports the model types for the interface

`bun run dev` also serves the interface alone at `http://localhost:1420` with sample posts, for
working on the interface in a browser. Add `?session=signedOut`, `starting`, `signingIn` or
`resuming` to see the other screens; `resuming` shows the saved home and merges newer posts above it
after a moment.

To check the contract against real recorded responses, point `BASALT_RECORDED` at a folder of
`.json` bodies with their `.address` siblings and run
`cargo test -p basalt-contract --test recorded -- --ignored`.

## Repository layout

- `app` the desktop app and composition root
- `ui` the interface
- `sdk` the plugin surface and the generated model types
- `plugins` the built-in plugins, such as appearance, navigation, panels, links and the digest
- `crates/model` the stable types
- `crates/contract` the site's responses turned into the model
- `crates/engine` the site webview, the feed, the filter and the session
- `crates/bridge` the authenticated, read-only local listener
- `crates/article` linked pages fetched on a gesture and turned into a safe article
- `crates/assistant` the assistant's providers, prompts, streaming client and Keychain item
- `crates/mcp` the MCP server that reads through the bridge
- `fixtures` synthetic responses for tests, in the site's real shape; real recordings stay in the
  git-ignored `fixtures/recorded`
- `documentation` the guide, the changelog and the decisions
- `scripts` the naming and rules checks

## License

MIT. See the LICENSE file.
