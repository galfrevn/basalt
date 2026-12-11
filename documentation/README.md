# Basalt

Basalt is a calm, fast, native-feeling desktop reader for your social timeline. It runs the
site in a hidden webview with your own session and shows posts in its own interface. There are
no API keys and no server: everything stays on your computer.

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

## Repository layout

- `app` the desktop app and composition root
- `ui` the interface
- `sdk` the generated types and the client surface
- `plugins` optional extensions
- `crates/model` the stable types
- `crates/contract` the site's responses turned into the model
- `crates/engine` the hidden window and its hook
- `fixtures` recorded responses for tests
- `documentation` the guide, the changelog and the decisions
- `scripts` the naming and rules checks

## License

MIT. See the LICENSE file.
