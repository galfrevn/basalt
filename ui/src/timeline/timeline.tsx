import { isSameSurface, type Entry, type Feed as SurfaceFeed, type Surface } from "@basalt/sdk";
import { memo, useRef, type ReactNode } from "react";
import { Feed, type FeedRow } from "@/components/feed/feed";
import { Spinner } from "@/components/spinner";
import { useHost, useSelection, useSnapshotValue, useSurfaceFeed } from "@/host/context";
import { Screen } from "@/shell/screen";
import { Placeholder } from "./placeholder";
import { Post } from "./post";

const placeholders = 8;
const estimatedHeight = { base: 100, line: 20, charactersPerLine: 60, media: 300, quote: 110 };

const loading: SurfaceFeed = { status: "loading", entries: [], filtered: [] };

function identify(entry: Entry): string {
  return entry.identifier;
}

function estimatePost(entry: Entry): number {
  if (entry.kind !== "post") return 0;
  const { post, repostedBy } = entry;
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
  return entry.kind === "post" ? (
    <Post entry={entry} position={position} total={total} isSelected={isSelected} />
  ) : null;
}

export const Timeline = memo(function Timeline({
  surface,
  title,
  tabs,
  empty,
  header = null,
  renderRow = renderPost,
  estimate = estimatePost,
  isFocusRequired = false,
}: {
  surface: Surface;
  title: string;
  tabs?: ReactNode;
  empty: ReactNode;
  header?: ReactNode;
  renderRow?: (entry: Entry, row: FeedRow) => ReactNode;
  estimate?: (entry: Entry) => number;
  isFocusRequired?: boolean;
}) {
  const host = useHost();
  const feed = useSurfaceFeed(surface) ?? loading;
  const isActive = useSnapshotValue((snapshot) => isSameSurface(surface, snapshot.surface));
  const selection = useSelection();
  const pending = useRef(false);
  function loadMore() {
    if (!isActive || feed.status !== "ready" || pending.current) return;
    pending.current = true;
    void host.feed.loadMore().finally(() => {
      pending.current = false;
    });
  }
  const isLoading = feed.status === "loading" && !feed.entries.length;
  return (
    <Screen title={title} label={title} tabs={tabs}>
      <Feed
        label={title}
        items={feed.entries}
        identify={identify}
        estimate={estimate}
        renderRow={renderRow}
        selected={isActive ? selection : null}
        isBusy={feed.status !== "ready"}
        onEndReached={loadMore}
        header={header}
        isFocusRequired={isFocusRequired}
      >
        {isLoading && (
          <div role="status" aria-label="Loading posts">
            {Array.from({ length: placeholders }, (_, position) => (
              <Placeholder key={position} position={position} />
            ))}
          </div>
        )}
        {feed.status === "ready" && !feed.entries.length && empty}
        {feed.status === "loadingMore" && (
          <div className="grid place-items-center py-space-8">
            <Spinner label="Loading more posts" />
          </div>
        )}
      </Feed>
    </Screen>
  );
});
