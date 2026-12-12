# Export format

JSON export contains one post as an object, or an array of objects in the requested order when
more than one post is requested. Its fields are:

| Field              | Type           | Meaning                                                                    |
| ------------------ | -------------- | -------------------------------------------------------------------------- |
| `identifier`       | string         | Stable post identifier.                                                    |
| `author`           | object         | The author's `name` and `handle`, both strings.                            |
| `text`             | string         | Readable text with link labels and code content.                           |
| `createdAt`        | string         | Creation time as provided by the model.                                    |
| `counts`           | object         | `replies`, `reposts`, `quotes`, `likes`, `bookmarks` and nullable `views`. |
| `mediaUrls`        | string array   | Photo or video source addresses, in order.                                 |
| `links`            | string array   | Link, mention and tag targets, in text order.                              |
| `quotedIdentifier` | string or null | Identifier of the quoted post, when present.                               |

Markdown export keeps post order, links, code, media and quoted posts. Export uses cached posts;
an unavailable identifier fails the request rather than silently omitting a post.
Videos are links. The browser preview produces sample JSON from invented posts; markdown remains a
marked sample rather than a real export.
