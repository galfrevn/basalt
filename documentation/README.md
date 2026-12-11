# Basalt

Basalt is a calm, fast, native-feeling desktop reader for your social timeline. It runs the
site in a hidden webview with your own session and shows posts in its own interface. There are
no API keys and no server: everything stays on your computer.

## Using it

Open the app and sign in on the site's own page; Basalt never sees your password, and the
session stays on your computer between launches. The timeline shows whichever tab you last chose
on the site, and reaching the end loads more.

| Key       | Action                                |
| --------- | ------------------------------------- |
| `j` / `k` | Next and previous post                |
| `Enter`   | Open the selected post in the browser |
| `t`       | Switch between light and dark         |
| `f`       | Show what was filtered and why        |
| `?`       | Show the shortcuts                    |

Ads, engagement bait and a short word list are filtered before they reach the screen. Plugins
can add their own words; see [plugins.md](plugins.md).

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
working on the interface in a browser. Add `?session=signedOut`, `starting` or `signingIn` to see
the other screens.

To check the contract against real recorded responses, point `BASALT_RECORDED` at a folder of
`.json` bodies with their `.address` siblings and run
`cargo test -p basalt-contract --test recorded -- --ignored`.

## Repository layout

- `app` the desktop app and composition root
- `ui` the interface
- `sdk` the plugin surface and the generated model types
- `plugins` the built-in plugins: appearance, navigation and panels
- `crates/model` the stable types
- `crates/contract` the site's responses turned into the model
- `crates/engine` the site webview, the feed, the filter and the session
- `fixtures` synthetic responses for tests, in the site's real shape; real recordings stay in the
  git-ignored `fixtures/recorded`
- `documentation` the guide, the changelog and the decisions
- `scripts` the naming and rules checks

## License

MIT. See the LICENSE file.
