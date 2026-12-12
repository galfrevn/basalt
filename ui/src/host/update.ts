import type { Entry, Feed, FeedChange, Published, Snapshot, Update } from "@basalt/sdk";

type Applied = Published | "stale" | "gap";

function applyFeed(feed: Feed, change: FeedChange): Feed | null {
  const filtered = change.filtered ?? feed.filtered;
  if (change.order === null && change.entries.length === 0)
    return { status: change.status, entries: feed.entries, filtered };
  const known = new Map(feed.entries.map((entry) => [entry.identifier, entry]));
  for (const entry of change.entries) known.set(entry.identifier, entry);
  const order = change.order ?? feed.entries.map((entry) => entry.identifier);
  const entries: Entry[] = [];
  for (const identifier of order) {
    const entry = known.get(identifier);
    if (entry === undefined) return null;
    entries.push(entry);
  }
  return { status: change.status, entries, filtered };
}

function applyChanges(snapshot: Snapshot, update: Update): Snapshot | null {
  const next: Snapshot = { ...snapshot };
  for (const change of update.changes) {
    switch (change.field) {
      case "session":
        next.session = change.value;
        break;
      case "surface":
        next.surface = change.value;
        break;
      case "header":
        next.header = change.value;
        break;
      case "viewer":
        next.viewer = change.value;
        break;
      case "feed": {
        const feed = applyFeed(snapshot.feed, change.value);
        if (feed === null) return null;
        next.feed = feed;
        break;
      }
      case "thread":
        next.thread = change.value;
        break;
      case "preferences":
        next.preferences = change.value;
        break;
      case "trends":
        next.trends = change.value;
        break;
      case "pending":
        next.pending = change.value;
        break;
      case "notice":
        next.notice = change.value;
        break;
      case "restorePosition":
        next.restorePosition = change.value;
        break;
      case "leftOff":
        next.leftOff = change.value;
        break;
      case "kept":
        next.kept = change.value;
        break;
      case "missed":
        next.missed = change.value;
        break;
      case "digest":
        next.digest = change.value;
        break;
      default:
        change satisfies never;
        return null;
    }
  }
  return next;
}

export function applyUpdate(published: Published, update: Update): Applied {
  if (update.revision <= published.revision) return "stale";
  if (update.base !== published.revision) return "gap";
  const snapshot = applyChanges(published.snapshot, update);
  return snapshot === null ? "gap" : { revision: update.revision, snapshot };
}
