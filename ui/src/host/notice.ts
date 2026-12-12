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
  head: EntryIdentifier | null;
  firstVisible: EntryIdentifier | null;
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
      head: entries[0]?.identifier ?? null,
      firstVisible: null,
      isAtTop: true,
    };
    positions.set(key, fresh);
    return fresh;
  };

  const refresh = () => {
    const { surface, entries } = read();
    const position = positionFor(surface, entries);
    if (position.isAtTop || position.head === null) {
      position.head = entries[0]?.identifier ?? null;
      position.firstVisible = null;
      publish(nothing);
      return;
    }
    const headIndex = entries.findIndex((entry) => entry.identifier === position.head);
    if (headIndex < 0) {
      position.head = entries[0]?.identifier ?? null;
      publish(nothing);
      return;
    }
    const visibleIndex =
      position.firstVisible === null
        ? -1
        : entries.findIndex((entry) => entry.identifier === position.firstVisible);
    const end = visibleIndex < 0 ? headIndex : Math.min(headIndex, visibleIndex);
    const unseen = entries.slice(0, Math.max(0, end));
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
      if (!isSameSurface(visibility.surface, surface)) return;
      const position = positionFor(surface, entries);
      position.firstVisible = visibility.firstVisible;
      position.isAtTop = visibility.isAtTop;
      refresh();
    },
    sync: refresh,
    clear() {
      const { surface, entries } = read();
      const position = positionFor(surface, entries);
      position.isAtTop = true;
      position.firstVisible = null;
      refresh();
    },
  };
}
