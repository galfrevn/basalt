# Basalt

## Product

Basalt is an open source, minimal and beautiful desktop client for X, for people who spend hours a day there.

It uses no X API and no server. The app loads x.com in a hidden webview on the user's own computer, with the user's own session. X's own JavaScript makes every request; Basalt only listens to the responses, turns them into its own model and shows them in its own UI. That keeps it free, and the traffic looks like a normal browser tab.

What it adds over x.com: a calm, fast, native-feeling reading experience, themes, keyboard shortcuts, and filters that hide slop before it reaches the screen.

It is built with Tauri 2, React and TypeScript for the UI, and Rust for the core. It is MIT licensed. Neither the name nor the logo uses "X" or "Twitter".

## MVP scope

The MVP is a demo that looks great in a short video. It is not v0.1.

**In**
- macOS 14 or later only.
- Login with an X username and password only, on the real x.com page, with 2FA when the account has it. The app never sees the password, and the session survives quitting and reopening the app.
- Reaching the end of any feed loads more posts.
- Actions on a post: like, repost, bookmark and reply, each started only by a gesture of the reader and carried out by the site's own page in the hidden window.
- The home timeline with its two tabs (For you and Following), switched from the app, and a notice for new posts that shows them without moving what the reader is looking at.
- Profiles (header and the posts, replies and media tabs), a post with its replies, search (posts and people), notifications, bookmarks and lists.
- A layout of our own: a navigation sidebar and a reading column, customizable by the reader. Cards with author, avatar, text with expanded links, date, photos, video, counts, repost and quote.
- Themes (light, dark and more), accent colors, fonts and text size, chosen by the reader. Integrated title bar and translucent macOS background.
- Plugins the reader can turn on and off, and a command palette (`Command K`) that reaches every command.
- A slop filter with fixed rules: ads, engagement bait and a word list. Every hidden post keeps its reason, and a counter shows how many were filtered.
- Shortcuts: `j` and `k` to move, `Enter` to open the post, `o` to open it in the browser, `t` to switch theme, `f` to show what was filtered.

**Out**
- Windows and Linux.
- Login with Google, Apple or passkeys.
- Following, posting a new thread, quoting, direct messages and editing or deleting posts.
- Local database and local search.
- Signing, notarization, updater and CI.
- Publishing crates.

## Code and structure rules

These rules come from [galfrevn/blossom](https://github.com/galfrevn/blossom), adapted to Basalt.

### Where things go

- The Rust core holds every rule: what a post is, how X's responses are read, what gets filtered and in what order. The React UI renders the state it receives and sends user intents back; it decides nothing. Would a future Windows build need the same rule? Then it belongs in Rust.
- Only `crates/contract` knows X's response format. Every boundary crossing uses explicit types: no `serde_json::Value` or `any` passes between layers.
- Dependencies point inward: `crates/model` depends on nothing, `crates/contract` and `crates/engine` depend on `model`, and `app/` is the one composition root that wires them.
- Generated code (the TypeScript types from the Rust model) lives in a `generated/` folder, is git-ignored and is never edited by hand.

```
/
├─ app/                Tauri app and composition root
├─ ui/                 React + TypeScript + Vite
├─ crates/
│  ├─ model/           basalt-model: Post, User, Media and the other stable types
│  ├─ contract/        basalt-contract: X's responses into the model
│  └─ engine/          basalt-engine: the hidden x.com window and its hook
├─ fixtures/           recorded responses for tests; real ones stay git-ignored
├─ documentation/      README.md, changelog.md, decisions/
├─ scripts/            naming.ts and rules.ts
├─ .claude/            settings.json and hooks/
├─ AGENTS.md           symlink to CLAUDE.md
└─ Cargo.toml  package.json  rust-toolchain.toml  lefthook.yml  commitlint.config.ts
   .editorconfig  .oxlintrc.json  .oxfmtrc.json  tsconfig.json  .gitignore
```

### Names

- File and folder names are one lowercase word. The folder path carries the context: `timeline/filter.rs`, not `timeline_filter.rs`. When a name needs two words, the first one is a folder. The Tauri project therefore lives in `app/`, not `src-tauri/`, and files whose names a tool requires (`tauri.conf.json`, `vite.config.ts`, `Cargo.toml`) are listed as exceptions in `scripts/naming.ts`.
- One primary type per file. A small error or private helper may sit next to the type it serves.
- Identifiers are long and unabbreviated: `identifier`, not `id`; `configuration`, not `config`; no `msg`, `err`, `e`, `i`, `idx`, `ctx`, `res` or `btn`. Booleans read as questions: `is_promoted`, `isExpanded`.
- A name a protocol requires keeps its wire spelling only at the boundary, through `#[serde(rename = "...")]`.

### Code

- Write only what is needed now: no speculative abstraction, parameter or generic. Add one when the second real use appears.
- Delete what a change makes unused in the same change. Never comment it out or keep it behind a flag.
- A forwarding layer is not an abstraction: if a type only calls the same method on another type, delete it.
- Code carries no comments and no `TODO`, `FIXME`, `HACK` or `XXX`. When something needs explaining, rename it or extract a function whose name says it. The reason for a decision goes in the commit body or in `documentation/decisions/`.
- A dependency is a cost: add one only when it saves substantial work, and justify it in the commit body.
- A value that comes from outside (the page, a response) never enters the text of a script. Scripts take parameters.

### Rust

- Edition 2024, workspace resolver 3, toolchain pinned in `rust-toolchain.toml` with `rustfmt` and `clippy`.
- Shared metadata and every dependency version live in `[workspace.package]` and `[workspace.dependencies]`; crates use `.workspace = true`. Crate names are `basalt-<folder>`, with `publish = false`.
- Every crate root starts with `#![deny(unused, dead_code)]`.
- `cargo clippy --all-targets -- -D warnings` and `cargo machete` must pass.
- No `dbg!`, `todo!` or `unimplemented!`. Library errors use `thiserror`.
- `[profile.dev.package."*"] opt-level = 2`, so dependencies are fast in development.

### TypeScript and UI

- Everything runs through Bun: `bun install`, `bun run`, `bunx`. Never npm, npx, pnpm or yarn.
- `oxfmt` formats and `oxlint` lints, with `correctness` and `suspicious` as errors and `no-unused-vars` as an error. `knip` finds unused files and dependencies.
- `tsconfig.json` uses `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noImplicitOverride`, `noFallthroughCasesInSwitch` and `verbatimModuleSyntax`.
- Two-space indentation (four in Rust), LF line endings and a final newline, set in `.editorconfig`.
- React 19 and Tailwind 4, whose theme is the design tokens in `ui/src/styles/globals.css`; `clsx` with `tailwind-merge` for class names.
- Every visual value (color, font, spacing, size, radius, duration) is a token. A component that needs a value the tokens lack adds the token first.
- Respect Reduce Motion. Every interactive element is reachable by keyboard and labeled for VoiceOver.
- Every screen holds 120 frames per second while scrolling and switching: long lists are virtualized, scroll handlers never read layout, animations touch only `transform` and `opacity`, images decode off the main thread, and rows re-render only when their own data changes.

### Tests

- Test names are sentences that state the behavior: `a_promoted_entry_is_filtered_with_its_reason`.
- Unit tests sit next to the code in `#[cfg(test)] mod tests`, or in a `tests.rs` inside the module's folder.
- Tests never read or write the real files of whoever runs them: temporary folders and doubles. No test touches x.com.

### Privacy

- Logs carry operation names, counts and timings, never post text, handles, cookies or headers.
- Nothing the page sends can trigger an action; actions start only from an explicit gesture of the user.

### Commits

- Conventional Commits, checked by commitlint in the `commit-msg` hook: `type(scope): subject`, all lowercase, English, imperative, 72 characters at most, no trailing period. The body is lowercase too and explains why.
- Types: `feat`, `fix`, `refactor`, `perf`, `style`, `docs`, `test`, `build`, `ci`, `chore`, `revert`. Scopes: `app`, `bridge`, `ui`, `engine`, `contract`, `model`, `theme`, `filter`, `sdk`, `plugins`, `documentation`, `repo`, `ci`. A new workspace adds its scope to `commitlint.config.ts`.
- Never credit a co-author or a tool, in a commit or in a pull request.
- Merge, never rebase or force-push. A merge commit reads `chore(repo): merge main into <branch>`.

### Commands and checks

- Everything runs through `bun run`: `generate`, `dev`, `build`, `lint`, `format`, `test`.
- `lefthook` runs, before each commit, `scripts/naming.ts`, `scripts/rules.ts`, `oxfmt`, `oxlint` and `rustfmt`, and commitlint on the message. `.claude/hooks` format each edited file, check its name and block npm, rebase and force-push. When a check fails, fix the cause; never work around it.
- A change is finished when `bun run format` leaves no diff and `lint`, `build` and `test` pass, the documentation it made untrue is updated, and a change a user would notice adds a line under Unreleased in `documentation/changelog.md`.
- A decision worth recording gets a short file in `documentation/decisions/` with Status, Context, Decision and Consequences.
