# MCP server

## Status

Accepted

## Context

Agents that speak the Model Context Protocol launch a server as a child process and exchange
JSON-RPC messages with it over standard input and output. The local bridge already serves cached
posts over HTTP on loopback, behind a token in an owner-only file. The bridge falls back to the
next free port when 4747 is busy, so a client that assumes 4747 could send the token to another
process. The bridge crate depends on the engine, which depends on Tauri.

## Decision

- `crates/mcp` is a separate binary, `basalt-mcp`, that the MCP client starts. It calls the bridge
  for every tool and keeps no state between calls.
- The JSON-RPC loop is written by hand with `serde` and `serde_json`. It needs four methods and no
  transport other than standard input and output, so an SDK and an async runtime would cost more
  than the loop. `serde_json` gains its `raw_value` feature, so the method and tool name are read
  before the parameters and arguments are parsed into their own types.
- The HTTP request to the bridge is written by hand on a `TcpStream`, and `httparse`, already used
  by the bridge, reads the response.
- The bridge writes its bound address to `bridge-address` next to its token while it runs. The
  server reads both files on each call and accepts only a loopback address.
- The server does not depend on the bridge or the engine, so it does not build Tauri. It mirrors
  the documented export format and the surface names in its own types. Tests start the real bridge
  with a fake cache, so a change to either side fails them.
- The engine exposes the author thread of any cached conversation, and the bridge serves it at
  `/v1/thread/<id>` with the same token and host checks as its other reads.
- Only the handshake revisions of the protocol are supported. The `2026-07-28` revision drops the
  handshake for per-request metadata and `server/discover`. A client that speaks both revisions
  falls back after `server/discover` returns method not found.

## Consequences

- Adding a bridge read means a change in the bridge, in the server types and in the tests that
  join them.
- A client that speaks only the `2026-07-28` revision cannot use the server until it adds that
  revision.
- A stale `bridge-address` file after a crash points at a closed port, and the server reports that
  the bridge is not running.
