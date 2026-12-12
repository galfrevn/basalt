import type { Entry } from "@basalt/sdk";
import { useRef } from "react";
import { Feed, type FeedRow } from "@/components/feed/feed";
import { Spinner } from "@/components/spinner";
import { useHost, useSelection, useSnapshotValue } from "@/host/context";
import { Placeholder } from "./placeholder";
import { Post } from "./post";

const placeholders = 8;
const estimatedHeight = { base: 100, line: 20, charactersPerLine: 60, media: 300, quote: 110 };

function identify(entry: Entry): string {
  return entry.identifier;
}

function estimate({ post, repostedBy }: Entry): number {
  const characters = post.text.reduce(
    (total, fragment) =>
      total + (fragment.kind === "text" ? fragment.text.length : fragment.target.length),
    0,
  );
  return (
    estimatedHeight.base +
    (repostedBy ? estimatedHeight.line : 0) +
    Math.ceil(characters / estimatedHeight.charactersPerLine) * estimatedHeight.line +
    (post.media.length ? estimatedHeight.media : 0) +
    (post.quote ? estimatedHeight.quote : 0)
  );
}

function renderPost(entry: Entry, { position, total, isSelected }: FeedRow) {
  return <Post entry={entry} position={position} total={total} isSelected={isSelected} />;
}

function Empty() {
  return (
    <div className="mx-auto flex max-w-sm flex-col gap-space-2 px-space-8 py-space-16 text-center">
      <h2 className="text-3xl font-bold tracking-display text-foreground">Nothing to read yet</h2>
      <p className="text-base text-balance text-secondary">
        When the people you follow post, it shows up here, without the noise.
      </p>
    </div>
  );
}

export function Timeline() {
  const host = useHost();
  const feed = useSnapshotValue((snapshot) => snapshot.feed);
  const selected = useSelection();
  const pending = useRef(false);
  function loadMore() {
    if (feed.status !== "ready" || pending.current) return;
    pending.current = true;
    void host.feed.loadMore().finally(() => {
      pending.current = false;
    });
  }
  const isLoading = feed.status === "loading" && !feed.entries.length;
  return (
    <>
      <header
        className="flex h-column-header shrink-0 items-center border-b border-border px-space-4"
        data-tauri-drag-region
      >
        <h1 className="pointer-events-none text-xl font-bold text-foreground">Home</h1>
      </header>
      <Feed
        label="Timeline"
        items={feed.entries}
        identify={identify}
        estimate={estimate}
        renderRow={renderPost}
        selected={selected}
        isBusy={feed.status !== "ready"}
        onEndReached={loadMore}
      >
        {isLoading && (
          <div role="status" aria-label="Loading posts">
            {Array.from({ length: placeholders }, (_, position) => (
              <Placeholder key={position} position={position} />
            ))}
          </div>
        )}
        {feed.status === "ready" && !feed.entries.length && <Empty />}
        {feed.status === "loadingMore" && (
          <div className="grid place-items-center py-space-8">
            <Spinner label="Loading more posts" />
          </div>
        )}
      </Feed>
    </>
  );
}
