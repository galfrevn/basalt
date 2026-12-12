# MCP server

`basalt-mcp` lets an agent read the posts that Basalt has already loaded. It speaks the Model
Context Protocol over standard input and output, and it reads through the [local bridge](bridge.md).
It never loads a page, makes a site request or acts on the account.

## Set up the server

1. Build the server with `cargo build -p basalt-mcp`. The binary is `target/debug/basalt-mcp`, next
   to the app that `bun run dev` runs. `bun run build` builds it too.
2. In Basalt, open Settings and turn on **Local bridge** under Plugins.
3. Choose **Copy MCP configuration** and paste the snippet into the configuration of your MCP
   client.

Settings shows **Copy MCP configuration** only when `basalt-mcp` sits next to the running Basalt
executable. Otherwise, write the configuration yourself with the absolute path of the binary:

```json
{
  "mcpServers": {
    "basalt": {
      "command": "/absolute/path/to/basalt/target/debug/basalt-mcp"
    }
  }
}
```

The configuration holds no token. On every call, the server reads the bridge token and the bridge
address from the Basalt data folder, `~/Library/Application Support/dev.basalt.app`. A regenerated
token therefore works without a restart of the client.

## Tools

Every tool only reads.

| Tool            | Arguments                   | Result                                                                        |
| --------------- | --------------------------- | ----------------------------------------------------------------------------- |
| `list_surfaces` | none                        | The cached feeds, with their count of visible posts and minutes since update. |
| `read_feed`     | `surface`, optional `limit` | The first posts of a cached feed, in the order the reader sees them.          |
| `read_post`     | `identifier`                | The post, or its whole conversation in reading order when it is cached.       |
| `read_thread`   | `identifier`                | The thread that the author wrote around the post, in reading order.           |
| `search_cached` | `text`, optional `limit`    | Posts in the cached feeds whose text, author name or handle has every word.   |

`surface` is one of `home-for-you`, `home-following`, `bookmarks` and `notifications`. `limit` is
between 1 and 100, and 20 when it is left out. `identifier` is the identifier that each post shows
in brackets. The search ignores case and returns each post once.

Each result has two parts. The text part is compact markdown for the model, one post per
paragraph. `structuredContent` has the same posts in the [export format](export.md), with `total`
for the count before `limit` applied. A thread needs at least two connected posts by its author,
and it is available once the conversation of the post was opened in Basalt.

## Errors

A problem with the bridge or the cache comes back as a tool result with `isError` set and a
sentence that says what to do:

- The bridge is off, or Basalt is not running.
- Basalt is signed out.
- The feed, post or thread is not cached yet.
- The bridge refused the token.

Invalid arguments are tool errors too, so the model can correct them. An unknown tool is a
JSON-RPC error with code `-32602`, and an unknown method has code `-32601`.

## Protocol

Messages are JSON-RPC 2.0, one per line. The server answers `initialize`, `ping`, `tools/list` and
`tools/call`, and ignores notifications. It supports the handshake revisions `2025-11-25`,
`2025-06-18`, `2025-03-26` and `2024-11-05`. A client that speaks only the `2026-07-28` revision,
which has no `initialize` handshake, cannot use this server. A client that speaks both revisions
falls back to `initialize` because `server/discover` returns method not found.

## Security

Post text comes from other people, so an agent should treat it as untrusted input. The server sends
the token only to the loopback address in `bridge-address`, the file that the bridge writes next to
its token while it runs. The server writes nothing to standard output except protocol messages,
and it logs nothing.
