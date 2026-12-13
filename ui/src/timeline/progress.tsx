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

function usePlace(entries: readonly Entry[], focal: PostEntry, anchor: Anchor) {
  const first = useSyncExternalStore(
    anchor.listen,
    () => anchor.value,
    () => anchor.value,
  );
  return placeOf(entries, focal, first);
}

export function ProgressText({
  entries,
  focal,
  anchor,
}: {
  entries: readonly Entry[];
  focal: PostEntry;
  anchor: Anchor;
}) {
  const place = usePlace(entries, focal, anchor);
  return (
    <span
      className={classes(
        "pointer-events-none text-xs whitespace-nowrap tabular-nums",
        place ? "text-muted" : "hidden",
      )}
      aria-hidden={place === null}
    >
      {place && `Reply ${place.reply} of ${place.replies}`}
      {place?.later && <span aria-hidden="true"> · </span>}
      {place?.later}
    </span>
  );
}

export function ProgressBar({
  entries,
  focal,
  anchor,
}: {
  entries: readonly Entry[];
  focal: PostEntry;
  anchor: Anchor;
}) {
  const place = usePlace(entries, focal, anchor);
  const progress = place ? place.reply / place.replies : 0;
  const filled: CSSProperties = {
    transform: `scaleX(${progress})`,
  };
  return (
    <div className="pointer-events-none sticky top-0 z-30 h-0">
      <span
        aria-hidden="true"
        className={classes(
          "absolute top-0 left-0 h-selection-bar w-full origin-left bg-accent transition-[transform,opacity] ease-standard motion-reduce:transition-none",
          progress > 0 ? "opacity-100" : "opacity-0",
        )}
        style={filled}
      />
    </div>
  );
}
