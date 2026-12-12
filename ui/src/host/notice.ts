import {
  isSameSurface,
  surfaceKey,
  type Author,
  type Disposable,
  type Entry,
  type EntryIdentifier,
  type Listener,
  type Surface,
} from "@basalt/sdk";

export interface Unseen {
  readonly count: number;
  readonly authors: readonly Author[];
}

interface Visibility {
  readonly surface: Surface;
  readonly firstVisible: EntryIdentifier | null;
  readonly isAtTop: boolean;
}

export interface Notices {
  readonly current: Unseen;
  subscribe(listener: Listener<Unseen>): Disposable;
  report(visibility: Visibility): void;
  sync(): void;
  clear(): void;
}

interface Position {
  known: Set<EntryIdentifier>;
  unseen: Set<EntryIdentifier>;
  isAtTop: boolean;
}

const nothing: Unseen = { count: 0, authors: [] };
const avatarLimit = 3;

function authorsOf(entries: readonly Entry[]): readonly Author[] {
  const seen = new Set<string>();
  const authors: Author[] = [];
  for (const entry of entries) {
    const author = entry.kind === "post" ? entry.post.author : null;
    if (!author || seen.has(author.identifier)) continue;
    seen.add(author.identifier);
    authors.push(author);
    if (authors.length === avatarLimit) break;
  }
  return authors;
}

function isSameUnseen(first: Unseen, second: Unseen): boolean {
  return (
    first.count === second.count &&
    first.authors.length === second.authors.length &&
    first.authors.every(
      (author, position) => author.identifier === second.authors[position]?.identifier,
    )
  );
}

export function createNotices(
  read: () => { surface: Surface; entries: readonly Entry[] },
): Notices {
  const listeners = new Set<Listener<Unseen>>();
  const positions = new Map<string, Position>();
  let current = nothing;

  const publish = (next: Unseen) => {
    if (isSameUnseen(next, current)) return;
    current = next;
    for (const listener of listeners) listener(current);
  };

  const positionFor = (surface: Surface, entries: readonly Entry[]): Position => {
    const key = surfaceKey(surface);
    const existing = positions.get(key);
    if (existing) return existing;
    const fresh: Position = {
      known: new Set(entries.map((entry) => entry.identifier)),
      unseen: new Set(),
      isAtTop: true,
    };
    positions.set(key, fresh);
    return fresh;
  };

  const refresh = (isTopReported: boolean) => {
    const { surface, entries } = read();
    if (surface.kind !== "home") {
      publish(nothing);
      return;
    }
    const position = positionFor(surface, entries);
    if (position.isAtTop && isTopReported) {
      position.known = new Set(entries.map((entry) => entry.identifier));
      position.unseen.clear();
      publish(nothing);
      return;
    }
    const previousIndex = entries.findIndex((entry) => position.known.has(entry.identifier));
    if (previousIndex >= 0) {
      for (const entry of entries.slice(0, previousIndex)) position.unseen.add(entry.identifier);
    }
    position.known = new Set(entries.map((entry) => entry.identifier));
    for (const identifier of position.unseen) {
      if (!position.known.has(identifier)) position.unseen.delete(identifier);
    }
    const unseen = entries.filter((entry) => position.unseen.has(entry.identifier));
    publish({ count: unseen.length, authors: authorsOf(unseen) });
  };

  return {
    get current() {
      return current;
    },
    subscribe(listener) {
      listeners.add(listener);
      return { dispose: () => void listeners.delete(listener) };
    },
    report(visibility) {
      const { surface, entries } = read();
      if (surface.kind !== "home" || !isSameSurface(visibility.surface, surface)) return;
      const position = positionFor(surface, entries);
      position.isAtTop = visibility.isAtTop;
      refresh(true);
    },
    sync: () => refresh(false),
    clear() {
      const { surface, entries } = read();
      if (surface.kind !== "home") return;
      const position = positionFor(surface, entries);
      position.isAtTop = true;
      refresh(true);
    },
  };
}
