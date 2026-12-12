import { surfaceKey, type Feed, type Snapshot, type Surface } from "@basalt/sdk";

type Plain = Readonly<Record<string, unknown>>;

function isPlain(value: unknown): value is Plain {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function identifierOf(item: unknown): string | undefined {
  return isPlain(item) && typeof item.identifier === "string" ? item.identifier : undefined;
}

function reconcileList(previous: readonly unknown[], next: readonly unknown[]): readonly unknown[] {
  const byIdentifier = new Map<string, unknown>();
  for (const item of previous) {
    const identifier = identifierOf(item);
    if (identifier !== undefined) byIdentifier.set(identifier, item);
  }
  let isUnchanged = previous.length === next.length;
  const merged = next.map((item, position) => {
    const identifier = identifierOf(item);
    const match = identifier === undefined ? previous[position] : byIdentifier.get(identifier);
    const kept = reconcileValue(match, item);
    if (kept !== previous[position]) isUnchanged = false;
    return kept;
  });
  return isUnchanged ? previous : merged;
}

function reconcileRecord(previous: Plain, next: Plain): Plain {
  const keys = Object.keys(next);
  let isUnchanged = keys.length === Object.keys(previous).length;
  const merged: Record<string, unknown> = {};
  for (const key of keys) {
    const kept = reconcileValue(previous[key], next[key]);
    if (kept !== previous[key] || !(key in previous)) isUnchanged = false;
    merged[key] = kept;
  }
  return isUnchanged ? previous : merged;
}

function reconcileValue(previous: unknown, next: unknown): unknown {
  if (Object.is(previous, next)) return previous;
  if (Array.isArray(previous) && Array.isArray(next)) return reconcileList(previous, next);
  if (isPlain(previous) && isPlain(next)) return reconcileRecord(previous, next);
  return next;
}

export function reconcile<Value>(previous: Value, next: Value): Value {
  return reconcileValue(previous, next) as Value;
}

function feedsBySurface(snapshot: Snapshot): Map<string, Feed> {
  const feeds = new Map(snapshot.kept.map((kept) => [surfaceKey(kept.surface), kept.feed]));
  feeds.set(surfaceKey(snapshot.surface), snapshot.feed);
  return feeds;
}

export function reconcileSnapshot(previous: Snapshot, next: Snapshot): Snapshot {
  const feeds = feedsBySurface(previous);
  const share = (surface: Surface, feed: Feed) => {
    const before = feeds.get(surfaceKey(surface));
    return before === undefined ? feed : reconcile(before, feed);
  };
  return reconcile(previous, {
    ...next,
    feed: share(next.surface, next.feed),
    kept: next.kept.map((kept) => ({ ...kept, feed: share(kept.surface, kept.feed) })),
  });
}
