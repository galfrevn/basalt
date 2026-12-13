import type { Disposable, EntryIdentifier, FindMatch, Found, Listener } from "@basalt/sdk";

import { createStore } from "@/host/store";

export interface FindView {
  readonly isOpen: boolean;
  readonly query: string;
  readonly loaded: number;
  readonly matches: readonly FindMatch[];
  readonly byEntry: ReadonlyMap<EntryIdentifier, FindMatch>;
  readonly position: number;
}

export interface Find {
  readonly current: FindView;
  subscribe(listener: Listener<FindView>): Disposable;
  open(): void;
  close(): void;
  ask(query: string): void;
  step(offset: number): void;
  refresh(): void;
}

export interface FindSources {
  find(query: string): Promise<Found>;
  select(entry: EntryIdentifier): void;
}

const empty: FindView = {
  isOpen: false,
  query: "",
  loaded: 0,
  matches: [],
  byEntry: new Map(),
  position: -1,
};

export function findTally(view: FindView): string {
  const posts = `${view.loaded} loaded ${view.loaded === 1 ? "post" : "posts"}`;
  if (view.query.trim() === "") return posts;
  if (view.matches.length === 0) return `No matches in ${posts}`;
  return `${view.position + 1} of ${view.matches.length} in ${posts}`;
}

export function createFind(sources: FindSources): Find {
  const store = createStore<FindView>(empty);
  let generation = 0;

  const ask = (query: string, isTyped: boolean) => {
    const asked = ++generation;
    void sources
      .find(query)
      .then((found) => {
        if (asked !== generation || !store.value.isOpen) return;
        const position = found.matches.length === 0 ? -1 : isTyped ? 0 : held(store.value, found);
        store.set({
          ...store.value,
          query,
          loaded: found.loaded,
          matches: found.matches,
          byEntry: new Map(found.matches.map((match) => [match.entry, match])),
          position,
        });
        const match = found.matches[position];
        if (isTyped && match) sources.select(match.entry);
      })
      .catch(() => {});
  };

  return {
    get current() {
      return store.value;
    },
    subscribe: (listener) => store.subscribe(listener),
    open() {
      if (store.value.isOpen) return;
      store.set({ ...empty, isOpen: true });
      ask("", true);
    },
    close() {
      generation += 1;
      store.set(empty);
    },
    ask(query) {
      store.set({ ...store.value, query });
      ask(query, true);
    },
    step(offset) {
      const { matches, position } = store.value;
      if (matches.length === 0) return;
      const next = (position + offset + matches.length) % matches.length;
      store.set({ ...store.value, position: next });
      const match = matches[next];
      if (match) sources.select(match.entry);
    },
    refresh() {
      if (!store.value.isOpen) return;
      ask(store.value.query, false);
    },
  };
}

function held(view: FindView, found: Found): number {
  const current = view.matches[view.position];
  const kept = current
    ? found.matches.findIndex((match) => match.entry === current.entry)
    : view.position;
  return Math.min(Math.max(kept, 0), found.matches.length - 1);
}
