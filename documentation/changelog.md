# Changelog

## Unreleased

- every icon is the one the design draws: the post actions, the views chart, the arrow that opens
  a post in the browser, the sidebar rail, the menus and the command palette now share one set of
  glyphs, and the verified badge carries a white tick as drawn
- a notification sets the whole list of people who acted in bold, "Mara Ellison, Theo Marsh and
  18 others", instead of bolding each name and leaving the commas and the "and" between them light
- a post, quote or notification from yesterday reads "1d", as the design draws it, instead of its
  date; from two days old it still reads its date
- on a 120 Hz display the app now draws at 120 frames per second instead of the 60 the system's
  web view holds pages to, so scrolling and every transition move twice as smoothly
- the command palette opens in about half the time it took, the first time of a session as well
  as every time after, because asking for it no longer makes the browser restyle every element on
  the page. The keyboard is still held inside it, the rest of the app is still hidden from a
  screen reader while it is up, and the feed behind it still does not scroll
- the menu bar draws the app's own mark beside the unread count, as a template the system tints
  with the bar, instead of the full-colour application icon shown as a solid light square
- while the "new posts" pill is up it keeps a band of the reading column to itself, so the line
  that marks where you left off reads under it instead of crossing the top of the feed as a bare
  accent rule
- bookmarks says how many posts you have saved, beside the title, and only once every saved post
  has been read: an exact count or none, never a guess. Removing a bookmark lowers it by one
- every post bookmarks sends you is drawn as saved, so its mark is filled before you touch it
- the title bar keeps the layout the design draws for 75 more pixels of window: the page title
  holds its own side of the bar and "What I missed" keeps its words until the bar really runs
  out of room, instead of giving both up at once well before it has to
- the "What I missed" chip is the width the design draws, and so is the line that marks where
  you left off
- the command palette, the settings panel, the shortcuts panel, the composer, the filtered
  list and the image viewer appear the moment you ask for them the first time, instead of a
  third of a second later
- the first command palette of a session opens in about the time a later one takes, because
  the app builds it once out of sight while it has nothing else to do
- a filled button is the width the design draws and its words read in the ink the design draws:
  no button carries a layout border any more, which used to make each of them two pixels wider
- press Command and Return on a person in the command palette to open their profile in your
  browser, as the palette's footer now says
- the command palette opens in a single frame however many commands it holds
- closing the command palette puts the keyboard back where it was before you opened it
- an outlined button is the outline the design draws: a hairline ring around the colour it sits
  on, instead of a black fill and a heavier border that made it wider than it is drawn
- a column in the columns layout names itself: a list column is headed with the list's name and
  a profile column with the person's name, instead of the words "List" and "Profile"
- "Add this screen as a column" is offered only on a screen that can become one: the lists
  overview, a post and your history no longer show a command that did nothing
- the hint bar and the focus notice float on the shadow the design draws, and the token that
  carried it twice carries it once
- a notice that something could not be done sits under the shadow the design draws, and its
  mark reads in the text colour with the red kept for the outline
- while you sign in, the lock beside the notice and the globe on the waiting page read in
  the text colour the design draws instead of green and grey
- the account menu is the width the design draws and each account sits in a row the height
  of its picture
- in the plugin list each name, note and required badge sits on the line the design draws,
  and the badge is the height it is drawn at
- every line in settings sits where the design draws it: the panel title, the section list
  and each row label and note keep the type's own line height instead of a looser one
- the words on a light filled button read in the dark ink the design draws instead of pure
  black, and the sentence under the sign in heading is the size the design draws
- the four counters on the caught up card centre their number and label inside their cell,
  the way the design draws them
- the command palette and the session ended dialog cast the same drop shadow and hairline as
  the settings and shortcuts panels, and the dialog keeps the corner the design draws
- what the assistant writes in the context panel reads at the line spacing the design draws,
  the same one the summary of what you missed already uses
- the lines of text inside a theme card have the soft corners the design draws instead of
  fully rounded ends, and the accent dot beside them stays a circle
- the icons in the post menu and the account menu read in the colour of the row they sit in,
  as the design draws them, instead of a dimmer grey
- every switch reads the way the design draws it in every theme: a grey track with a muted knob
  when it is off, a blue track with a white knob when it is on, and no shadow under the knob
- the navigation rail sits where the design draws it: two pixels in at the top, two between
  rows, with the unread dot and the filtered count pinned to the same corner, and the row
  that widens it keeps one glyph in both states
- every row of the collapsed rail tells voiceover its name, which the hidden labels used to
  leave it without
- links inside a post read in the accent colour in every theme: the light and paper themes
  no longer darken them away from the colour the design draws
- "Notifications that mention @handle" in the palette now opens the mentions that person wrote:
  the title bar names them with a crumb back to all mentions, loading more stays on them, and
  leaving the screen or choosing the other tab shows everyone again
- in the split layout one screen owns the title bar: the feed keeps its title and tabs while the
  post beside it adds only how far into the replies you have read
- the reading width you choose is visible again: wide widens the measure of the article reader,
  a linked page and focus mode, and comfortable keeps the measure the design draws
- the accent dots in the welcome steps are the size they are in settings, from one token
- finishing onboarding reaches the core again: the command it calls was registered without the
  permission the interface needs to call it
- what I missed opens with a summary the assistant writes, whenever the assistant runs on a model
  of your own on this mac
- the settings and shortcuts panels cast the drop shadow the design draws, and the plugin list
  reads in the drawn order, with the ones that only answer keys at the end
- a mention reads as a row with a bell, the person and what they did on the all notifications tab,
  the way the design draws it, and stays a full post card on the mentions tab
- enter on a selected notification opens the post it is about, and the profile of whoever followed
  you when there is no post; enter on a person in search results opens their profile
- the search field sits flush at the left of the title bar on a results screen, where the screen
  title would be, with the result tabs at the right edge
- a post and its replies match the design: the focal post carries a 44px photo, 20px reading text,
  a link card, the full tally of replies, reposts, quotes, likes, bookmarks and views, and an
  action row of four evenly spread icons with a solid Reply pill, between hairlines
- an accent bar under the title bar shows how far into the replies you have read, beside the
  position text and an outlined Read as article button
- a reply you select shows its accent bar at its own indent, and a collapsed branch offers its
  Show N replies button in the accent colour
- the article reader and a linked page fill the reading panel with page margins, 17px reading text
  and an outlined Copy as Markdown button, and the screen under a linked page no longer leaves its
  own title in the title bar
- the avatar at the foot of the rail opens the account list: read as any account signed in on this
  Mac, see how many notifications the others have, add another one on the site's own page, or sign
  out of this one, with control shift and a digit to switch
- each account keeps its own session, cache, history, reading position and filters, while the theme,
  the layout and the plugins stay the reader's; whatever one account had before this change moves
  into its own folder untouched
- the context panel floats over the reading panel as the design draws it, and the assistant fills
  it with the post you asked about, the answer as it arrives behind a caret, the provider and
  model it runs on, and Stop with its Esc key beside Copy
- the post inspector reads as the design draws it: four copy buttons, the facts as a monospaced
  grid of times, counts and flags, and the exported data in colour under them
- a hover card over a name opens the profile without leaving the keyboard behind: the card carries
  an Open profile button, and drops the banner and the place for the counts in full
- filtered posts open as a floating panel with a chip per reason and its count: one chip shows
  what that rule hid, and every row carries a badge with the rule and the words that matched
- command f finds words in the posts already loaded: the bar says which match you are on, how
  many there are and in how many posts, enter and shift enter walk them, every match is
  highlighted and the one you are on is marked brighter and selected, and escape closes the bar
- typing @ in the command palette lists the people the app has already seen, with their picture,
  name, handle and whether they follow you or you follow them, and offers to search their posts
  or open their mentions; > keeps the palette to commands and / searches posts
- compact density reads as one line again: a 28px picture, the repost mark in green, the name, the
  text cut to one line and the time, all on the same 16px margin as the rest of the column
- the reading pane and the columns are separate cards with the window showing between them, each
  column with its own header, its key, how fresh it is and a button to close it
- a column nobody has opened yet shows nothing until it loads, instead of placeholders that never
  resolve, and adding a screen that is already a column just moves to it
- focus mode leaves the window bare: no rail, no title, a thin strip with the traffic lights, the
  reading column filling the panel and a hint at the foot saying Escape leaves
- a poll shows its choices with the share of every vote, the one you chose, how many voted and
  whether it is over; a tap opens the post in the browser, where voting happens
- media an author marked as sensitive arrives blurred, with the reason and a way to show it
- a quote the site withheld says so where the quote would be, instead of leaving a gap
- a filtered post can be kept in its place in the column, with the rule that hid it and a way to
  show it, from a new switch in settings
- a like, repost or bookmark that did not go through says so on the post, with one gesture to try
  again, instead of only a notice that scrolls away
- a reply on its way says so beside its name and dims its actions, so the row no longer changes
  shape while it sends
- a post written in another language offers a translation from your own model, which replaces the
  text in the card with the language it came from and one gesture back to the original

- every post carries a menu, opened from the dots beside its byline or by a right click anywhere on
  it: reply, repost, bookmark, copy the link or the Markdown, open it in the browser, explain,
  translate, inspect, hide it, mute its author, or pick one of its words to filter from now on, each
  with the key that runs it and reachable with the arrow keys
- the semicolon key labels every action button and link in view with two letters: type them and that
  button is pressed, with a pill at the foot of the panel and escape to leave
- the first run welcomes a new reader in three steps before the feed: pick a theme and an accent
  and watch them apply, choose what should never reach you and see how much of your last posts
  that would have hidden, and practice the keys on a sample post; it is shown once, and a reader
  who already had the app never sees it
- the lists, list, history and digest screens match the design: list rows with rounded thumbnails,
  the owner's photo and a chevron, a list header as a horizontal block, history rows with circular
  icon badges and its search, pause and clear controls in the title bar, and a digest with a bold
  overview headline over a bordered summary card
- a day heading in history is no longer part of the row below it, so clicking a heading opens
  nothing and the keyboard lands on the row itself
- a history row says what it was: a search shows its words and the part of search it opened, a
  profile shows the handle, an article shows how many posts it holds
- the digest interests field adds what you type only when you press Enter, never when you leave it
- the app lives in the menu bar: a status item carries how many notifications you have not read,
  and the popover it opens lists the three newest, the posts waiting at home and how much you
  missed, with rows that open the right screen, pause the updates for an hour or quit
- closing the window no longer quits: the feed keeps arriving in the background, every five
  minutes instead of every twenty seconds, and option and space brings the window back from
  wherever you are
- every empty screen now says what is missing in the same shape, with the next step on it: retry a
  screen that could not load, open a page the site refuses to share
- notices are one family of pills over the reading column: what went wrong and an invitation to try
  again, what was copied, the key the app is waiting on, and a post you just hid with an Undo that
  brings it straight back
- home marks the end of what arrived while you were away: a card there says you are caught up,
  with how long you read today, how many posts went by, how many the filters took out and how
  many you saved, and offers to close the app for now or to keep reading
- the command palette keeps its result groups under their headings, draws an icon for every
  command, shows its shortcut beside the title, marks the theme already in use with a check, and
  ends in a footer with the arrow hints and how many commands there are
- the shortcuts sheet fills the window: a filter field in its header, the six groups in two
  columns, and no command with a key left out of them
- key caps everywhere are a flat hairline ring in the monospaced face, the way the design draws
  them
- the way in matches the new look: the sign in screen reads as one left-aligned column with the
  mark, the promise and what the app costs you, signing in frames the site's own page inside the
  reading panel, and opening a session fills that panel with placeholder rows under a status pill
- the reply dialog quotes the post you answer with its author, relative time and text, and the
  media viewer carries its controls in one pill with the count, the size and the alternative text

- losing the network no longer stalls the app: the title bar says you are offline, the feed you
  already have stays readable with the time it was saved, and one gesture tries the site again
- a like, repost or bookmark made while offline is kept, shown on the post as waiting, and sent
  when the connection returns
- a session the site ends keeps every feed you had loaded: a dialog offers signing in again on the
  site's own page, or reading what was saved
- the sidebar carries the number of unread notifications, which clears when you open them
- a notification that arrived since you last read them is tinted in the accent colour and says
  "unread" aloud, and every row now reads as one line: who acted, what they did and the post
- a profile reads as the design draws it: the name, post count and tabs sit in the title bar, the
  banner is an inset rounded card with the picture straddling its edge, and a button opens the
  profile in the browser
- the media tab of a profile and of search show three columns of square tiles, each video with
  how long it lasts, and the profile says how many photos and videos it holds
- search puts its field in the reading column with the `/` hint, and the trends below it carry
  their rank, how many posts they hold and when they were last updated; `j` and `k` walk them and
  enter opens one
- search results move the field and the tabs into the title bar, and a person in the results reads
  as name, handle, bio and followers

- a new look: Plus Jakarta Sans and JetBrains Mono come with the app, every theme takes its
  colors, type and motion from the design, each screen puts its title, tabs and actions in the
  window's own title bar, the sidebar is a narrow rail of icons that opens into labels, and the
  posts sit in a rounded panel inset from the window edge
- settings opens as a two-pane dialog: a column on the left for Appearance, Layout, Filters and
  Plugins, one section at a time on the right, and the keyboard shortcuts at the foot of the
  column. Appearance shows the six themes as previews in their own colors, the accent as a row of
  dots, the two font pickers and a text size slider with a sample sentence that follows it
- the plugins section counts how many of them are on, marks the ones the app needs as Required,
  and keeps each plugin's own settings behind a chevron on its row
- settings has a filters section: every rule has a switch and a count of what it hid this week,
  the word list is yours to edit word by word, and muted accounts are listed with the day you
  muted them and a way to undo it
- three proposed rules can be switched on: replies with only emoji under a post you open,
  accounts younger than thirty days in replies and search, and copies of a post you already saw
  today
- the words the reader filters by are no longer hidden: a new word list starts from the ones the
  app applied out of sight, and every one of them can be removed
- videos play inline and in the viewer again: the core fetches them in ranges, at the size the
  player needs inline and the largest in the viewer, and keeps only a little in memory
- like, repost and bookmark fill and count at once and stay that way through the round trip; they
  revert with a notice only when the site says no or does not answer, and a second tap before
  the first is sent cancels it
- a sent reply shows at once under its post as sending, then becomes the real reply, or says it
  was not sent

- resting on a post with `j` and `k` or the pointer downloads its first photo at full size, and
  resting on an author downloads their profile picture, so opening either rarely waits on the network
- a fast scroll asks for the next page earlier, about two seconds ahead of where you will be, so
  a quick reader rarely meets the loading spinner at the bottom
- while you scroll, the photos, avatars and link card pictures of the next screen of posts in that
  direction download quietly in the background, so a fast scroll or a jump finds them ready
- the sidebar keeps its width and sits right against the content, which takes the rest of the
  window; a wider window widens the rows, header and banners while text stays at the reading width
- the title bar strip, the sidebar and the window are solid in the theme color, with no
  translucent material showing through
- tooltips are small, take the theme's colors and show only their label
- posts with a link show its preview card: a large photo card or a compact card with a thumbnail,
  the title, description and domain; clicking opens the browser and read here opens it in the app
- hover cards show the bio, counts, location and whether they follow you for any author on screen,
  not only after a search or a profile visit, and the banner of profiles you have visited
- loading more posts sends the interface only what changed, at most once per frame, and the filter
  remembers each post's verdict until a rule changes
- scrolling a feed forces less layout, and search people rows no longer redraw when a page loads
- choose how screens are arranged in layout settings or the command palette: single, split with a
  reading pane beside the feed, or two to three columns
- the reading pane shows the selected post with its replies as `j` and `k` move, `Enter` moves into
  it and `Escape` comes back
- columns show a home tab, a list, notifications, bookmarks, a search or a profile side by side;
  `Control 1` to `Control 3` focus a column, which loads fresh posts while the others say when
  they were last updated
- add the shown screen as a column or remove the focused one from the command palette; switching
  tabs inside a column keeps that tab
- compact density shows each post on one line, and `Enter` or `Space` expands it in place
- history lists the posts, profiles, searches and articles you opened, by day, with a search box,
  pause and clear; it stays on your computer and its plugin can be turned off
- tabs on home, profiles, search and notifications are plain text with a short accent underline that
  slides to the chosen tab, and stays still with reduce motion
- choose the text font and the code font from a suggested set or any font installed on the mac,
  with live previews and search, and set the text size with a slider
- replies in an open post nest under the post they answer, with thread lines, folding with `h` and
  the arrows, `shift p` for the parent post and a header that shows which reply you are reading
- drag the window from a slim title bar strip across the top, clear of the traffic lights
- headers stay opaque in every mode, focus mode included
- the context panel slides in over the reading column instead of pushing it aside
- the collapsed sidebar is only as wide as its icons
- hovering, clicking and collapsing the sidebar and toggling the context panel redraw far less
- what i missed gathers the home posts from both tabs that arrived since your last visit, ranked
  and grouped into sections; open it from the pill on home, with `g m` or from the palette
- choose people you never want to miss and topics from the digest or settings, cap how many posts
  each person gets, and count reposts and replies for less
- mark everything on home as seen from the digest, which moves both tabs to their newest post
- the filter prepares its phrases once instead of for every post, so feeds are filtered faster
- both home feeds stay cached however many other screens open after them
- returning to a feed keeps your place: home, its tabs, profiles, lists, bookmarks,
  notifications and search go back to the row you left, and newer posts wait behind the pill
- images download once at the smallest size that covers their place on screen and come from a
  512 MB disk cache afterwards, and the media viewer frees full-size photos when it closes
- read a post's linked article inside the app with `Shift O`, Read here on its link card, or
  Option-click on the link; it shows the title, author, date and reading time, copies as markdown,
  and offers the browser when the page cannot be read
- an optional mcp server lets agents list, read and search cached feeds, posts and author threads,
  and the local bridge settings copy its configuration
- an optional assistant, off by default, explains a post, summarizes a conversation, translates a
  post and sums up what you missed, with a model on this mac or a remote provider whose key stays
  in the keychain and which is shown what it will receive before the first request
- point at or tab to an author, mention or link to see a card with what basalt already knows,
  from an optional hover cards plugin that is on by default
- home opens at once with the posts from your last visit at your reading position, and the newest
  posts arrive above them without moving you
- a later first page of a home tab, such as after an action or a tab switch, adds its posts above
  instead of replacing the feed you are reading
- voiceover announces the focus mode hint once and stops reading it after it fades
- tab moves once per post author instead of stopping on both the avatar and the name
- with reduce motion on, the command palette and delayed spinners appear and leave without fading
- secondary and muted text reach a contrast of at least 4.5:1 on every surface of every theme
- voiceover announces new home posts once, reads loading states, filtered counts and image
  descriptions, and tells whether the filtered panel is open
- scrolling any feed drops fewer frames: rows further down mount between frames, tooltips in rows
  load when first pointed at or focused, and tabs no longer redraw while a page loads
- focus mode keeps post actions subtly visible without changing row height
- focus mode centers reading and quiets navigation and post actions, with a shortcut and layout setting
- restore the exact home feed row, including a repost of a post also shown separately
- restore to the next remembered row when the top one is no longer in the first page
- keep the latest reading position when the window is hidden right after scrolling
- scrolling before the saved position is restored, or a refreshed home feed, cancels the restore
- restore the reading position separately for each home tab when its first page contains the post
- mark where you left off when newer home posts arrive above the newest one you have seen
- turn reading position restoration on or off in settings under layout
- inspector controls retain keyboard focus without triggering reading shortcuts
- inspector selection follows the current route instead of showing a previous feed
- preview exports use the current feed's copy of a post
- inspector json strings preserve repeated spaces
- inspector facts omit unavailable language information
- inspect a selected post's export and facts in an optional developer panel
- article reading preserves conversation selection, follows the longest author thread, and uses the chosen column width
- copy an article thread from the command palette or shortcut sheet, without acting on hidden conversation posts
- read connected author threads as articles, with a keyboard shortcut and an optional reader plugin
- copy an article's author thread as markdown from the reader
- the browser preview includes a five-post author thread
- the app starts with less code: dialogs load the first time they open, and switching screens
  no longer redraws the hidden home timelines
- the local bridge follows its plugin switch, including when plugins are disabled
- the local bridge refuses reads while signed out and clears cached feeds on sign-out
- invalid bridge tokens recover automatically, and tokens can be regenerated while the bridge is off
- an optional local bridge lets agents and scripts read cached posts with a private token
- the shortcuts sheet is wider, wraps long titles and focuses its filter when opened
- the filtered count aligns with its label, and shortcut selection avoids an extra focus ring
- restore saved hidden posts and muted authors even when their posts are not loaded
- quiet rules cover quoted posts and notification previews, and reading shortcuts follow focus across feeds
- hide selected posts and mute authors locally, with undo in the filtered panel
- page through the reading column with space and shift space, or reach the end with shift g
- two-key destination shortcuts show a waiting hint and the shortcuts sheet can be searched
- use `g g` for the feed top, `u` for new home posts, `n` and `p` for tabs, and escape to clear selection
- photos remain visible without cross-origin access, and the viewer has a quieter backdrop and icon controls
- media viewer copying, zoomed panning, keyboard controls and reduced-motion playback are more reliable
- a full-window media viewer with navigation, zoom, panning, alternative text and copy controls
- copying exports preserves the clipboard gesture and keeps code, links and videos readable
- inline and fenced code in posts appear in a monospaced surface, with a copy button for blocks
- copy post links, markdown, json and loaded conversations with commands and keyboard shortcuts
- the command palette floats alone over the dimmed window, and settings show every font and text
  size choice at every text size
- loading rows match the posts they stand for, pinned posts get the same top spacing as reposts,
  initials avatars have a visible fill, rows show a pressed state, and the search header is as
  tall as the tabbed headers
- an empty home timeline and a screen that failed to load use the shared empty state
- screen loading failures offer a retry, and long posts fold to their actual rendered size
- long posts expand without a blank gap, and feed images request variants sized for their slots
- other screens load after home and are prefetched when the app is idle
- a command palette finds commands, searches, profiles and themes, with recent commands first
- palette shortcuts toggle reliably, matched commands lead searches, and search focus stays in place
- like, repost, bookmark and reply from under each post or with `l`, `Shift R`, `b` and `r`;
  the post changes at once, dims while the site confirms, and goes back with a short note when
  the site refuses or does not answer
- reply opens a composer with the parent post, a count of the characters left, `Command Enter`
  to send and `Esc` to cancel, and the reply appears under its parent in the conversation
- posts show whether you liked, reposted or bookmarked them, in pink, green and the accent color
- keep plugin and appearance settings reliable when snapshots or saves arrive out of order, and
  improve light-theme accent contrast and selection indicators
- adjust appearance and layout in a settings dialog and turn optional plugins on or off live
- choose from four text sizes
- choose a system, serif, rounded or monospace font
- choose an accent color for links, selection and controls
- choose dim, midnight, paper or slate alongside light and dark with theme previews in settings
- list headers load independently, list pagination continues correctly, and keyboard selection and
  scrolling stay aligned on list screens
- post conversations keep their replies when the single-post response arrives late, and enter opens the focal post in the browser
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
- bookmarks show the posts saved for later, and lists sit in titled sections with their banner
  thumbnail, owner and member summary; opening a list shows its banner, description, owner and
  counts above its own feed, each read from the site's own responses
- home tells you when newer posts have arrived while you read further down: a floating
  `N new posts` pill with their avatars waits at the top of the column, and clicking it or
  pressing `.` returns you to the top without losing your place
- each home tab keeps its own scroll position and selection, and the hidden site is asked for
  newer posts while home is on screen so the pill stays current
- the new posts notice survives filtering and stays visible until the reader reaches the top;
  background refresh no longer interrupts loading more posts
- search has a field reached from anywhere with `/`, top, latest, people and media tabs, a
  trending list before a query, person rows that open the profile and a three-column media grid
- search media results support keyboard selection and continue loading across partial grid rows
- profiles show the banner, avatar, name with its badge, bio with links and mentions, location,
  website and join date, the following and followers counts, and the posts, replies and media
  tabs, with the pinned post first; the profile in the sidebar is your own
- profile pages stay with the right account, including when switching profiles or accounts;
  empty pages clear stale posts and newly arrived posts stay below a pinned post
- a post opens with the conversation under it: the focal post larger with its full date and
  labelled counts, ancestors and replies joined by thread lines, and more replies at the end
- notifications with all and mentions tabs: likes, reposts and new followers arrive as rows with
  their people and the post they touched, mentions open as full posts, and the mentions tab keeps
  its own empty state
- notifications keep quoted mentions as full posts, and missing dates no longer interrupt reading
- the rail, the account row, the digest and a confirmation panel sit on the measurements the
  design draws: the rail steps every 38px, twelve point metadata keeps a fifteen point line, the
  expanded account row grows to its two lines, the digest keeps its twenty point gutter and the
  confirmation panel its rounder corners and tighter padding
- a column holding a list is headed List, instead of the word the code uses for it
