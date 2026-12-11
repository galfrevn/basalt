# Tooling

## Status

Accepted

## Context

Basalt is a desktop app built with Tauri 2, React 19 and TypeScript for the interface and Rust
for the core. The repository needs one set of tools that installs and runs the same way for
everyone, checks the rules in AGENTS.md before a commit, and keeps the JavaScript and Rust
sides independent.

## Decision

- Bun is the only JavaScript runtime and package manager. It installs the workspaces, runs the
  scripts and provides `bunx`, so nobody needs a second tool.
- `oxlint` lints the TypeScript and React code, with `correctness` and `suspicious` as errors,
  and `oxfmt` formats it. Both are written in Rust, start fast and need no plugin setup.
- `knip` finds unused files and dependencies, so dead code is removed in the change that makes
  it dead.
- `lefthook` runs the checks before each commit: the naming and rules scripts, the formatter,
  the linter and `rustfmt` on the staged files, and `commitlint` on the message.
- `commitlint` keeps commit messages conventional and lowercase, with a fixed list of types and
  scopes, so the history stays readable and every change carries a reason.
- The Claude Code hooks format each edited file, check its name and block `npm`, `npx`, `pnpm`,
  `yarn`, rebase and force push, so the rules hold while a change is being written and not only
  when it is committed.

## Consequences

- A new workspace or a new commit scope has to be added to `package.json`, `knip.json` or
  `commitlint.config.ts`, which keeps the lists explicit.
- The checks run on every commit and in `bun run lint`, so a violation is caught before it
  reaches `main`.
- The tools are pinned in `bun.lock`, so everyone runs the same versions.
