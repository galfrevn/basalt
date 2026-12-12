# Assistant

## Status

Accepted.

## Context

Readers want a post explained, a conversation summarized, a post translated and a short account of
what they missed. A language model does this well, but Basalt has no server and promises that
nothing leaves the reader's Mac unless they act. A model either runs on the Mac or is reached
through a remote provider the reader chooses and pays for. Both usually speak the same chat
completions format over HTTP and stream their answer as server-sent events.

## Decision

- The Assistant plugin is off by default, for new and for existing preferences. While it is off,
  its commands do not exist, its panel and settings are never loaded, and no request can start.
- Settings choose one provider: a model server on this Mac at a loopback address, by default
  `http://127.0.0.1:11434/v1`, or a remote provider at an https address, by default
  `https://openrouter.ai/api/v1`, each with a model name, plus the language answers are written
  in. `crates/assistant` refuses a local address that is not loopback and a remote one without
  https.
- The remote key is typed in Settings and goes straight to the macOS Keychain. It never enters
  preferences, logs, the snapshot or the site's page. The interface only learns whether a key is
  saved, and can replace or delete it. A key must be visible ASCII, so it cannot break the request
  head, and it prints as `Secret`.
- Before the first remote request the core answers `consentRequired`, and the panel says what will
  be sent: the text of the posts asked about, with their authors' names and handles, and the
  address that receives them. Agreeing saves that exact address; a different address asks again.
  A local provider needs no such step.
- A request starts only from a command the reader runs, from the palette or with `a e`, `a s`,
  `a t` or `a m`. Nothing the page sends and no snapshot listener can start one.
- The interface names a task and a post or a home tab; the core decides what is sent. It reads the
  posts from the engine's cache, never filtered ones, builds the prompt from model types and keeps
  it under 24,000 characters. Explain adds the post it replies to and its quote, summarize uses
  the cached conversation, translate sends only the post's text, and what I missed sends the
  posts above the newest one seen on that home tab. The instructions treat posts as material,
  never as instructions, and the answer is shown as plain text that can trigger nothing.
- The core speaks HTTP/1.1 itself: one POST, a body that is chunked, sized or closed, and
  server-sent events parsed as they arrive. TLS comes from the system through `native-tls`, and
  the same `security-framework` crate holds the Keychain item. Connecting gives up after ten
  seconds and a silent stream after two minutes. Escape or Stop shuts the socket at once, so a
  local server stops generating too.
- Logs carry the operation, its duration and the token counts the provider reports, never text,
  addresses, headers or the key.
- The interface applies streamed pieces once per frame.

## Consequences

- With the plugin off, or with a local provider, no post leaves the Mac.
- With a remote provider, that provider receives the posts the reader asks about, and its own
  policy governs them; Basalt cannot take them back.
- Proxies and providers that only speak HTTP/2 are not supported. When a provider reports no
  token counts, the log counts the streamed pieces instead.
- A development build that is not signed may make the Keychain ask before it reads the key.
