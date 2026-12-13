<img src="documentation/media/banner.png" width="100%" alt="Basalt. Your timeline, calm and fast. A quiet desktop reader for macOS that runs on your own computer, with your own session.">

<h4 align="center">
  <a href="#build-and-run">Build and run</a> ·
  <a href="documentation/README.md">Docs</a> ·
  <a href="documentation/plugins.md">Plugins</a> ·
  <a href="documentation/decisions">Decisions</a> ·
  <a href="documentation/changelog.md">Changelog</a>
</h4>

<p align="center">
  <a href="LICENSE"><img src="https://shieldcn.dev/github/license/galfrevn/basalt.svg?logo=lu:Scale&variant=secondary&mode=dark&font=geist" alt="MIT license" /></a>
  <a href="https://github.com/galfrevn/basalt/stargazers"><img src="https://shieldcn.dev/github/stars/galfrevn/basalt.svg?variant=secondary&mode=dark&font=geist" alt="GitHub stars" /></a>
  <br />
  <a href="#build-and-run"><img src="https://shieldcn.dev/badge/macOS-14%2B.svg?logo=apple&variant=secondary&mode=dark&font=geist" alt="macOS 14 or later" /></a>
  <a href="crates"><img src="https://shieldcn.dev/badge/core-Rust.svg?logo=rust&variant=secondary&mode=dark&font=geist" alt="Core in Rust" /></a>
  <a href="app"><img src="https://shieldcn.dev/badge/app-Tauri%202.svg?logo=tauri&variant=secondary&mode=dark&font=geist" alt="App in Tauri 2" /></a>
  <a href="ui"><img src="https://shieldcn.dev/badge/ui-React%2019.svg?logo=react&variant=secondary&mode=dark&font=geist" alt="Interface in React 19" /></a>
  <a href="#build-and-run"><img src="https://shieldcn.dev/badge/runs-locally.svg?logo=lu:HardDrive&variant=secondary&mode=dark&font=geist" alt="Runs only on your computer" /></a>
</p>

## Introduction

**Basalt** is a calm, fast, native-feeling desktop reader for the timeline you already spend hours on. It loads the site in a hidden window on your own Mac, with your own session; the site's own code makes every request, and Basalt only reads the responses, turns them into its own model and shows them in its own interface. No API keys, no server, no account of ours. Open source, MIT.

> [!WARNING]
> **Basalt is a personal project for local use only.** It is not affiliated with, endorsed by or connected to the social network whose site it loads, or to any company. No builds are published: you build it from source and run it on your own computer, with your own account, at your own risk. Reading a site through an app of your own may go against that site's terms of service, and the authors take no responsibility for what happens to your account. Basalt never sees your password, sends nothing anywhere but to the site itself, and never acts on your account unless you press something.

> [!NOTE]
> Basalt is a work in progress built for a demo. Some flows were tried only in a preview with invented data, and the site's responses change without notice, so things will break. To draw at 120 frames per second it turns on a private WebKit preference, which is one more reason it is not meant for the App Store or for distribution.

## Features

- **A reading column of its own.** Home with For you and Following, profiles, a post with its replies, search, notifications, bookmarks and lists, in a layout you shape: compact, focus, split or columns.
- **Newer posts never move what you read.** They wait behind a pill, Home reopens where you left off, and a divider marks the last post you had seen.
- **Slop filtered before it reaches the screen.** Ads, engagement bait and your own words, each hidden post with its reason and a counter to see them all.
- **What I missed.** A digest of the posts since your last visit, ranked and grouped, with the people you never want to miss first.
- **Keyboard first.** `j` and `k` to move, `Enter` to open, `⌘K` for a palette that reaches every command, hints to reach any link without the pointer.
- **Themes and type.** Light, dim, dark, paper and more, accent colors, fonts and text size, with an integrated title bar.
- **Smooth everywhere.** Virtualized lists and 120 frames per second on a ProMotion display.
- **In the menu bar.** Unread count and a popover with what is new, and `⌥Space` to bring the window forward.
- **Plugins.** [TypeScript modules](documentation/plugins.md) add commands, shortcuts, themes and filter words, and every one can be turned off.
- **More than one account,** each in its own session, switched with `⌃⇧1` to `⌃⇧9`.
- **For agents, read only.** A [local bridge](documentation/bridge.md) and an [MCP server](documentation/mcp.md) read the posts Basalt already loaded, off by default.

<p align="center">
  <img src="documentation/media/home.png" width="49%" alt="Home in Basalt: the For you tab with a reposted photo post, a post with a link card and a You left off here divider, beside the navigation rail">
  <img src="documentation/media/notifications.png" width="49%" alt="Notifications in Basalt: likes, a repost, new followers, a quote and a mention, each with its people and time">
</p>

<p align="center"><sub>Screenshots from the development preview, with invented people and posts.</sub></p>

## Build and run

Basalt runs on macOS 14 or later. You need the Xcode command line tools, [Bun](https://bun.sh) and [rustup](https://rustup.rs); the Rust toolchain is pinned in `rust-toolchain.toml` and installs itself.

```sh
git clone https://github.com/galfrevn/basalt.git && cd basalt
bun install && bun run dev
```

Sign in on the site's own page in the window that opens. The session stays on your Mac between launches, in the app's data folder.

| Command          | What it does                                             |
| ---------------- | -------------------------------------------------------- |
| `bun run dev`    | The app with live reload                                 |
| `bun run build`  | The interface and every crate                            |
| `bun run test`   | Rust and TypeScript tests; none of them touches the site |
| `bun run lint`   | Names, rules, oxlint, types, knip, clippy and machete    |
| `bun run format` | oxfmt and rustfmt                                        |

## How it is built

```
app/        Tauri app and composition root
ui/         React 19, TypeScript and Tailwind 4
plugins/    the plugins that ship with the app
crates/
  model/      Post, User, Media and the other stable types
  contract/   the only code that knows the site's response format
  engine/     the hidden window, its hook, the filter and the reading state
  article/    reader mode for linked articles
  bridge/     the local read-only bridge
  mcp/        the MCP server over the bridge
fixtures/   recorded responses for tests, all invented
```

The Rust core holds every rule: what a post is, how responses are read, what gets filtered and in what order. The interface renders the state it receives and sends intents back. Why things are the way they are lives in [documentation/decisions](documentation/decisions).

## Learn more

- [Documentation](documentation/README.md): everything the app does, screen by screen.
- [Plugins](documentation/plugins.md): what a plugin can add and how to write one.
- [Local bridge](documentation/bridge.md), [MCP server](documentation/mcp.md) and [export format](documentation/export.md).
- [Changelog](documentation/changelog.md).
- [License](LICENSE): MIT.
