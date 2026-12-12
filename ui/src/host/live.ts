import {
  feedOf,
  isSameSurface,
  shownSurface,
  surfaceKey,
  type Entry,
  type EntryIdentifier,
  type PostIdentifier,
  type Route,
  type Snapshot,
  type Surface,
} from "@basalt/sdk";

import { columnOf, splitOf, type PostSurface } from "./arrangement";
import { createStore, type Store } from "./store";

export const paneDelay = 250;

export interface Sources {
  route(): Route;
  snapshot(): Snapshot;
  selection(surface: Surface): EntryIdentifier | null;
  open(surface: Surface): void;
  keep(surfaces: readonly Surface[]): void;
  schedule(run: () => void, delay: number): () => void;
}

export interface Live {
  readonly pane: Store<PostIdentifier | null>;
  navigate(): void;
  refresh(): void;
  follow(): void;
  hold(): void;
}

function postOf(entry: Entry | undefined): PostIdentifier | null {
  if (entry?.kind === "post") return entry.post.identifier;
  if (entry?.kind === "notification") return entry.notification.post?.identifier ?? null;
  return null;
}

function postSurface(identifier: PostIdentifier): PostSurface {
  return { kind: "post", identifier };
}

export function createLive(sources: Sources): Live {
  const pane = createStore<PostIdentifier | null>(null);
  let target: Surface | null = null;
  let held: Surface | null = null;
  let keptKey: string | null = null;
  let cancelFollow: (() => void) | null = null;

  const followed = (snapshot: Snapshot, base: Surface): PostIdentifier | null => {
    const selected = sources.selection(base);
    if (selected === null) return null;
    return postOf(feedOf(snapshot, base)?.entries.find((entry) => entry.identifier === selected));
  };

  const apply = () => {
    const route = sources.route();
    const snapshot = sources.snapshot();
    const shown = shownSurface(route);
    const { arrangement, columns } = snapshot.preferences.layout;
    const split = arrangement === "split" ? splitOf(route) : null;
    const following = split?.reading === null ? followed(snapshot, split.base) : null;
    if (pane.value !== following) pane.set(following);
    if (held !== null && !isSameSurface(held, shown)) held = null;
    const kept =
      arrangement === "columns" && columnOf(route, columns) >= 0
        ? columns
        : split === null
          ? []
          : [split.base, split.reading ?? (following === null ? null : postSurface(following))];
    const visible = kept.filter((surface): surface is Surface => surface !== null);
    const key = visible.map(surfaceKey).join("\n");
    if (key !== keptKey) {
      keptKey = key;
      sources.keep(visible);
    }
    const next = following !== null && held === null ? postSurface(following) : shown;
    if (next !== null && !isSameSurface(next, target)) {
      target = next;
      sources.open(next);
    }
  };

  const stopFollowing = () => {
    cancelFollow?.();
    cancelFollow = null;
  };

  return {
    pane,
    navigate() {
      stopFollowing();
      apply();
    },
    refresh() {
      if (cancelFollow === null) apply();
    },
    follow() {
      if (sources.snapshot().preferences.layout.arrangement !== "split") return;
      stopFollowing();
      cancelFollow = sources.schedule(() => {
        cancelFollow = null;
        const snapshot = sources.snapshot();
        if (
          held !== null &&
          isSameSurface(snapshot.surface, held) &&
          snapshot.feed.status === "ready"
        )
          held = null;
        apply();
      }, paneDelay);
    },
    hold() {
      const shown = shownSurface(sources.route());
      if (shown === null || isSameSurface(shown, target)) return;
      held = shown;
      target = shown;
      sources.open(shown);
    },
  };
}
