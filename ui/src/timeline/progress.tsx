import type { Entry, PostEntry } from "@basalt/sdk";
import { useSyncExternalStore, type CSSProperties } from "react";
import type { FeedAnchor } from "@/components/feed/feed";
import { classes } from "@/styles/classes";
import { laterTime } from "./time";

export interface Anchor {
  readonly value: string | null;
  listen(listener: () => void): () => void;
  report(anchor: FeedAnchor): void;
}

export function createAnchor(): Anchor {
  let value: string | null = null;
  const listeners = new Set<() => void>();
  return {
    get value() {
      return value;
    },
    listen(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    report({ firstVisible }) {
      if (firstVisible === value) return;
      value = firstVisible;
      for (const listener of listeners) listener();
    },
  };
}

function placeOf(entries: readonly Entry[], focal: PostEntry, anchor: string | null) {
  const row = entries.find((entry) => entry.identifier === anchor);
  if (row?.kind !== "post" || !row.line || !focal.line) return null;
  const reply = row.line.ordinal - focal.line.ordinal;
  const replies = focal.line.replies;
  if (reply < 1 || replies < 1) return null;
  return {
    reply,
    replies,
    later: laterTime(focal.post.createdAt, row.post.createdAt),
  };
}

export function Progress({
  entries,
  focal,
  anchor,
}: {
  entries: readonly Entry[];
  focal: PostEntry;
  anchor: Anchor;
}) {
  const first = useSyncExternalStore(
    anchor.listen,
    () => anchor.value,
    () => anchor.value,
  );
  const place = placeOf(entries, focal, first);
  const filled: CSSProperties = {
    transform: `scaleX(${place ? place.reply / place.replies : 0})`,
  };
  return (
    <>
      <span
        className={classes(
          "pointer-events-none text-sm whitespace-nowrap text-secondary tabular-nums transition-opacity ease-standard motion-reduce:transition-none",
          place ? "opacity-100" : "opacity-0",
        )}
        aria-hidden={place === null}
      >
        {place && `Reply ${place.reply} of ${place.replies}`}
        {place?.later && <span aria-hidden="true"> · </span>}
        {place?.later}
      </span>
      <span
        aria-hidden="true"
        className={classes(
          "pointer-events-none absolute inset-x-0 -bottom-px h-thread-line origin-left bg-accent transition-[transform,opacity] ease-standard motion-reduce:transition-none",
          place ? "opacity-100" : "opacity-0",
        )}
        style={filled}
      />
    </>
  );
}
