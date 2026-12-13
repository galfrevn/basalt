import {
  isSameSurface,
  type Entry,
  type Feed,
  type FeedChange,
  type Published,
  type Snapshot,
  type Surface,
  type Update,
} from "@basalt/sdk";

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

const nothingShown: Feed = { status: "loading", entries: [], filtered: [] };

function shownFeed(snapshot: Snapshot, surface: Surface): Feed {
  if (isSameSurface(snapshot.surface, surface)) return snapshot.feed;
  return snapshot.kept.find((kept) => isSameSurface(kept.surface, surface))?.feed ?? nothingShown;
}

function shownSurface(snapshot: Snapshot, update: Update): Surface {
  let surface = snapshot.surface;
  for (const change of update.changes) if (change.field === "surface") surface = change.value;
  return surface;
}

function applyChanges(snapshot: Snapshot, update: Update): Snapshot | null {
  const next: Snapshot = { ...snapshot };
  for (const change of update.changes) {
    switch (change.field) {
      case "session":
        next.session = change.value;
        break;
      case "connection":
        next.connection = change.value;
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
        const feed = applyFeed(shownFeed(snapshot, shownSurface(snapshot, update)), change.value);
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
      case "trendsUpdatedAt":
        next.trendsUpdatedAt = change.value;
        break;
      case "pending":
        next.pending = change.value;
        break;
      case "notice":
        next.notice = change.value;
        break;
      case "outgoing":
        next.outgoing = change.value;
        break;
      case "restorePosition":
        next.restorePosition = change.value;
        break;
      case "leftOff":
        next.leftOff = change.value;
        break;
      case "caughtUp":
        next.caughtUp = change.value;
        break;
      case "kept": {
        const kept = [];
        for (const { surface, feed, title, updatedAt } of change.value) {
          const applied = applyFeed(shownFeed(snapshot, surface), feed);
          if (applied === null) return null;
          kept.push({ surface, feed: applied, title, updatedAt });
        }
        next.kept = kept;
        break;
      }
      case "missed":
        next.missed = change.value;
        break;
      case "digest":
        next.digest = change.value;
        break;
      case "savedAt":
        next.savedAt = change.value;
        break;
      case "savedPosts":
        next.savedPosts = change.value;
        break;
      case "unreadNotifications":
        next.unreadNotifications = change.value;
        break;
      case "filteredThisWeek":
        next.filteredThisWeek = change.value;
        break;
      case "translations":
        next.translations = change.value;
        break;
      case "accounts":
        next.accounts = change.value;
        break;
      case "tray":
        next.tray = change.value;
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
