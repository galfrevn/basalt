<img src="documentation/media/banner.png" width="100%" alt="Basalt. Your timeline, calm and fast. A quiet desktop reader for macOS that runs on your own computer, with your own session.">

<p align="center">
  <a href="LICENSE"><img src="https://shieldcn.dev/github/license/galfrevn/basalt.svg?logo=lu:Scale&variant=secondary&mode=dark&font=geist" alt="MIT license" /></a>
  <a href="#build-and-run"><img src="https://shieldcn.dev/badge/macOS-14%2B.svg?logo=apple&variant=secondary&mode=dark&font=geist" alt="macOS 14 or later" /></a>
  <a href="crates"><img src="https://shieldcn.dev/badge/core-Rust.svg?logo=rust&variant=secondary&mode=dark&font=geist" alt="Core in Rust" /></a>
  <a href="app"><img src="https://shieldcn.dev/badge/app-Tauri%202.svg?logo=tauri&variant=secondary&mode=dark&font=geist" alt="App in Tauri 2" /></a>
</p>

**Basalt** is a calm, fast desktop reader for the timeline you already use. It loads the site in a hidden window on your own Mac, with your own session, and shows the posts in its own interface. No API keys, no server.

> [!WARNING]
> A personal project for local use only. Not affiliated with any social network or company. No builds are published: build it yourself and use it at your own risk.

<p align="center">
  <img src="documentation/media/home.png" width="49%" alt="Home in Basalt: a reposted photo post, a post with a link card and a You left off here divider">
  <img src="documentation/media/notifications.png" width="49%" alt="Notifications in Basalt: likes, a repost, new followers, a quote and a mention">
</p>

## Features

- A reading column of its own, with layouts and themes.
- New posts never move what you are reading.
- Slop filtered before it reaches the screen.
- Keyboard first, with a `⌘K` palette for every command.
- 120 frames per second on ProMotion displays.
- Plugins, more than one account and a menu bar popover.

## Build and run

You need macOS 14 or later, [Bun](https://bun.sh) and [rustup](https://rustup.rs).

```sh
git clone https://github.com/galfrevn/basalt.git && cd basalt
bun install && bun run dev
```

## License

[MIT](LICENSE).
