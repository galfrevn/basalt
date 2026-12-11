# Plugins

A plugin is a TypeScript module that receives the host and registers what it adds. Every
registration returns a `Disposable`, and the host disposes all of them when the plugin stops.
The rules that decide what a post is and what gets hidden stay in the Rust core; a plugin adds
commands, themes and words, and reads the snapshot the core sends.

## A first plugin

```ts
import { definePlugin } from "@basalt/sdk";

export const quiet = definePlugin({
  identifier: "quiet",
  title: "Quiet",
  activate: (host) => [
    host.filter.contribute("quiet", ["spoiler", "breaking"]),
    host.themes.register({
      identifier: "dusk",
      title: "Dusk",
      appearance: "dark",
      tokens: { background: "#15131a", accent: "#c4a7ff" },
    }),
    host.commands.register({
      identifier: "quiet.dusk",
      title: "Switch to dusk",
      keys: ["d"],
      run: (current) => current.themes.apply("dusk"),
    }),
  ],
});
```

Add it to the list in `plugins/index.ts` and it runs at the next start.

## What the host offers

- `snapshot` and `subscribe`: the session, the feed with its filtered posts, and the preferences.
- `commands`: register a command with optional keys, run one, or list them.
- `themes`: register a light or dark theme that overrides any of the design tokens, apply one,
  or list them.
- `filter.contribute`: add words to the filter under a source name. Hidden posts carry the word
  and the source as their reason.
- `feed`: load more posts or open a post in the browser.
- `selection`: read, move or set the selected post.
- `panels`: open or close the filtered and shortcuts panels.

The types live in `sdk/src`, and the model types are generated from the Rust model by
`bun run generate`.
