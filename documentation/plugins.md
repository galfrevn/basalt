# Plugins

A plugin is a TypeScript module that adds commands, shortcuts, themes and filter words. It gets a
`context` when it starts and registers what it adds through it. The rules that decide what a post
is and what gets hidden stay in the Rust core; a plugin reads the snapshot the core sends and asks
for changes.

## A complete plugin

This one adds `shift+s`, which hides posts that mention spoilers and shows them again on the next
press.

```ts
import { definePlugin, type Disposable } from "@basalt/sdk";

export const spoilers = definePlugin({
  identifier: "spoilers",
  title: "Spoilers",
  description: "Hide posts that mention spoilers.",
  setup(context) {
    let hidden: Disposable | null = null;
    context.commands.register({
      identifier: "spoilers.toggle",
      title: "Hide spoilers",
      group: "Filters",
      keys: ["shift+s"],
      run() {
        if (hidden) {
          hidden.dispose();
          hidden = null;
        } else {
          hidden = context.filter.contribute(["spoiler", "finale", "leaked"]);
        }
      },
    });
  },
});
```

Put it in `plugins/spoilers/index.ts` and add it to the list in `plugins/index.ts`:

```ts
export const plugins: readonly Plugin[] = [navigation, appearance, panels, spoilers];
```

It runs at the next start, and its command appears in the shortcuts dialog (`?`) in the order of
that list. The title and short `description` appear in Settings under Plugins.

Readers can turn optional plugins off and on in Settings. Turning one off immediately stops it
and disposes its commands, themes, filter words and listeners; turning it back on runs `setup`
again. Disabled identifiers are saved with the reader's preferences and are not started on the
next launch. Set `isRequired: true` only for a plugin essential to the app: its switch is disabled
and the host keeps it enabled, even if its identifier appears in saved disabled plugins.

## Keys

| Write             | Means                                                           |
| ----------------- | --------------------------------------------------------------- |
| `j`               | the letter, without modifiers                                   |
| `shift+j`         | the letter with shift; `J` alone is refused as ambiguous        |
| `mod+k`           | Command and the letter; `cmd`, `command` and `meta` are aliases |
| `alt+j`, `ctrl+j` | Option or Control and the letter; `option` and `control` work   |
| `?`, `/`, `1`     | the symbol as typed; it already includes shift, so no `shift+`  |
| `Enter`, `Escape` | a named key, in any case                                        |

The other named keys are `space`, `tab`, `backspace`, `delete`, `up`, `down`, `left`, `right`,
`home`, `end`, `pageup`, `pagedown` and `plus`.

A key that another command already uses is never taken over: the first command keeps it, the
second loses only that key, and the conflict is printed to the console while `bun run dev` runs.
The same happens to a malformed key and to a command, theme or plugin whose identifier is taken.
Shortcuts do not run while the reader types in a field.

## Lifetime and failures

- Everything a plugin registers, in `setup` or later, is undone when the plugin stops. Each
  registration also returns a `Disposable`, to undo one thing early, as the example does.
- A `setup` that throws, or an async `setup` that rejects, stops only that plugin and undoes what
  it had registered. The app and the other plugins keep running.
- A command that throws shows a short notice; a snapshot listener that throws is reported and
  the other listeners still run.
- Start actions from commands, which run on a key the reader pressed. A snapshot listener should
  only read.

## The assistant

The built-in Assistant plugin is off by default. Once a reader turns it on and chooses a provider
in Settings, any plugin can start one of its tasks from a command: `explain`, `summarize` and
`translate` take a `post`, and `missed` takes a home `tab`. The answer streams into the context
panel, where Escape stops it. The core decides which posts are sent and asks the reader once
before anything goes to a remote provider; see
[decisions/assistant.md](decisions/assistant.md).

## Reference

| Member                                                                | What it does                                                                                                 |
| --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `definePlugin({ identifier, title, description, isRequired, setup })` | declares a plugin; `title` is the default group of its commands; `description` and `isRequired` are optional |
| `context.snapshot`                                                    | the session, feed, preferences and an optional connected author thread                                       |
| `context.subscribe(listener)`                                         | calls `listener` with every new snapshot                                                                     |
| `context.commands.register(command)`                                  | adds `{ identifier, title, group?, keys?, run }`                                                             |
| `context.themes.register(theme)`                                      | adds `{ identifier, title, appearance, tokens? }`                                                            |
| `context.themes.apply(identifier)`                                    | switches to a theme and saves the choice                                                                     |
| `context.themes.current`                                              | the theme in use, when it is registered                                                                      |
| `context.filter.contribute(words)`                                    | hides posts with any of the words; the reason shows the word                                                 |
| `context.actions.like(post)`                                          | likes a post, or removes the like when it is liked                                                           |
| `context.actions.repost(post)`                                        | reposts a post, or undoes the repost when it is reposted                                                     |
| `context.actions.bookmark(post)`                                      | bookmarks a post, or removes the bookmark when it is bookmarked                                              |
| `context.actions.reply(post, text)`                                   | sends `text` as a reply to a post                                                                            |
| `context.actions.compose(post)`                                       | opens the reply composer for a post                                                                          |
| `context.feed.loadMore()`                                             | loads the next posts                                                                                         |
| `context.feed.browse(post)`                                           | opens a post in the browser                                                                                  |
| `context.reader.toggle()`                                             | opens or closes the article reader when the current post has an author thread                                |
| `context.conversation.setCollapsed(post, isCollapsed)`                | folds or shows the replies under a reply in the open post                                                    |
| `context.inspector.toggle()`                                          | opens or closes the inspector for the selected post when the plugin is enabled                               |
| `context.history.isPaused`                                            | whether history recording is paused                                                                          |
| `context.history.setPaused(isPaused)`                                 | pauses or resumes history recording when the History plugin is enabled                                       |
| `context.history.clear()`                                             | removes every visit from history when the History plugin is enabled                                          |
| `context.links.toggle()`                                              | reads the selected post's web link inside the app, or closes the article when it is open                     |
| `context.links.copy()`                                                | copies the open linked article as markdown with its source                                                   |
| `context.assistant.run(task)`                                         | starts an assistant task, such as `{ kind: "missed", tab: "forYou" }`, when the Assistant plugin is enabled  |
| `context.selection.current`                                           | the selected entry, or `null`                                                                                |
| `context.selection.move(offset)`                                      | moves the selection by `offset` entries                                                                      |
| `context.selection.set(entry)`                                        | selects an entry, or clears with `null`                                                                      |
| `context.selection.isExpanded(entry)`                                 | whether a one line post of the compact density is expanded                                                   |
| `context.selection.toggleExpanded(entry)`                             | expands or folds a one line post of the compact density                                                      |
| `context.panels.toggle(panel)`                                        | opens or closes `"filtered"`, `"shortcuts"` or `"settings"`                                                  |
| `context.navigation.current`                                          | the destination, its surface and the surfaces stacked on it                                                  |
| `context.navigation.go(destination, surface?)`                        | shows a destination, such as `"digest"` or `"history"`, optionally on one of its surfaces                    |
| `context.navigation.open(surface)`                                    | stacks a surface, such as a profile or a post, on the current                                                |
| `context.navigation.select(surface)`                                  | replaces the surface shown, such as another tab, without a step                                              |
| `context.navigation.back()`                                           | returns from the last stacked surface                                                                        |
| `context.layout.update(change)`                                       | changes the sidebar, column width, density, context panel, arrangement or columns                            |
| `context.hover.start()`                                               | shows cards for people and links under the pointer or keyboard focus until disposed                          |
| `context.digest.markSeen()`                                           | marks everything on Home as seen and returns there, when the digest plugin is enabled                        |
| `context.digest.summarize(summarizer)`                                | offers a summary for the top of the digest; see below                                                        |

The built-in History plugin in `plugins/history` is a short example of a destination with its own
keys and commands. Turning it off in Settings also stops the core from recording history.

`register`, `contribute`, `subscribe` and `summarize` return a `Disposable`. The types live in `sdk/src`; the
model types are generated from the Rust model by `bun run generate`.

## Digest summaries

The digest plugin, on by default, shows the Home posts that arrived since the last visit. The core
chooses, ranks and groups them; a plugin can add a short text at the top through a `Summarizer`:

```ts
import { definePlugin, type Summarizer } from "@basalt/sdk";

const overview: Summarizer = async (digest) =>
  `${digest.missed} posts arrived in ${digest.sections.length} sections.`;

export const summaries = definePlugin({
  identifier: "summaries",
  title: "Summaries",
  setup(context) {
    context.digest.summarize(overview);
  },
});
```

The screen calls the summarizer with the digest when it opens and again when its posts change,
and shows the text it resolves to as plain text. The `AbortSignal` fires when the reader leaves or
the posts change, so a slow summarizer can stop. A summarizer that rejects or throws shows that the
summary could not be written. When several plugins register one, the latest is used. The digest
holds the text of the posts, so a summarizer that sends it anywhere should ask the reader first.
