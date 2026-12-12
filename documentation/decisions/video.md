# Video

## Status

Accepted.

## Context

Videos did not play in the app. The interface page asked the site's video host for the mp4
directly, from an origin of its own (`http://localhost:1420` in development, `tauri://localhost`
in a build). The video host refuses mp4 requests whose referrer is another origin, so every
inline player and the viewer stayed black. A page on the site itself plays the same files, so the
fix is to ask for them the way that page does, from the core, and not from the interface.

## Decision

- The contract reads every mp4 variant of a video, ordered by bitrate, into `Video.variants`.
  `source` stays the largest one, for links and export.
- The interface asks for `video://localhost/?variant=…&size=…&density=…`, with every variant and
  the length of the slot the player fills. The engine's `VideoStream` lets the contract choose:
  the smallest variant whose longer side covers the slot at the screen density, or the largest.
  The viewer asks with the video's natural size, so it gets the largest. Only `https` addresses
  on the site's video host are fetched; anything else is refused before a request is made.
- The app answers each request from Rust on a background thread. It reads the `Range` header
  (`bytes=a-b`, `bytes=a-` or `bytes=-n`; a missing or broken header is read as `bytes=0-`) and
  fetches the aligned 1 MiB chunk that holds its first byte, with a `Range` request of its own,
  the site's referrer and a browser user agent, on an ephemeral URL session without cookies or a
  cache. It answers `206 Partial Content` with `Content-Range`, `Content-Length`, `Content-Type:
  video/mp4`, `Accept-Ranges: bytes` and `Cache-Control: no-store`. When the answer is shorter
  than asked, the player asks again for the rest.
- Chunks are kept in memory only, at most 32 MiB in all, the least recently used dropped first.
  Nothing is written to disk. A range past the end answers `416` with `Content-Range: bytes
  */length`; a refused address answers `403`, and an unreachable host `502`.
- The interface's content security policy allows media only from itself and the `video` scheme.

## Consequences

- Seeking costs at most one 1 MiB request, and replaying a short loop is served from memory.
- A tauri custom protocol cannot stream a body, so each answer is one chunk held in memory while
  it is sent. Larger chunks would mean fewer requests but more memory per answer.
- The preview in a browser still points the player at the file itself, since it has no Rust core.
- When the site moves its video host or changes the file names that carry the size, only
  `crates/contract/src/video.rs` changes.
