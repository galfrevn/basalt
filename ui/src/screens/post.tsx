import { isSameSurface, type Entry, type Feed as SurfaceFeed, type Surface } from "@basalt/sdk";
import { MessageSquareText } from "lucide-react";
import { lazy, Suspense, useRef } from "react";
import { Button } from "@/components/arc/button/button";
import { Feed, type FeedRow } from "@/components/feed/feed";
import { Spinner } from "@/components/spinner";
import {
  useHost,
  useReader,
  useRouteValue,
  useSelection,
  useSnapshotValue,
  useSurfaceFeed,
} from "@/host/context";
import { Screen } from "@/shell/screen";
import { isActiveSurface } from "@/timeline/activity";
import { FocalPost } from "@/timeline/focal";
import { Post } from "@/timeline/post";
import { Placeholder } from "@/timeline/placeholder";
import { Empty } from "./empty";

const Reader = lazy(() => import("./reader").then((screen) => ({ default: screen.Reader })));

const placeholders = 6;
const estimatedHeight = {
  base: 100,
  focal: 280,
  line: 22,
  charactersPerLine: 60,
  focalCharactersPerLine: 50,
  media: 300,
  focalMedia: 440,
  quote: 110,
};

const loading: SurfaceFeed = { status: "loading", entries: [], filtered: [] };

function identify(entry: Entry): string {
  return entry.identifier;
}

function estimate(entry: Entry): number {
  if (entry.kind !== "post") return 0;
  const { post, repostedBy } = entry;
  const isFocal = entry.line?.isFocal === true;
  const characters = post.text.reduce(
    (total, fragment) =>
      total + ("text" in fragment ? fragment.text.length : fragment.target.length),
    0,
  );
  return (
    (isFocal ? estimatedHeight.focal : estimatedHeight.base) +
    (repostedBy ? estimatedHeight.line : 0) +
    Math.ceil(
      characters /
        (isFocal ? estimatedHeight.focalCharactersPerLine : estimatedHeight.charactersPerLine),
    ) *
      estimatedHeight.line +
    (post.media.length ? (isFocal ? estimatedHeight.focalMedia : estimatedHeight.media) : 0) +
    (post.quote ? estimatedHeight.quote : 0)
  );
}

function renderRow(entry: Entry, row: FeedRow) {
  if (entry.kind !== "post") return null;
  return entry.line?.isFocal === true ? (
    <FocalPost
      entry={entry}
      position={row.position}
      total={row.total}
      isSelected={row.isSelected}
    />
  ) : (
    <Post entry={entry} position={row.position} total={row.total} isSelected={row.isSelected} />
  );
}

export function PostScreen({ surface }: { surface: Extract<Surface, { kind: "post" }> }) {
  const host = useHost();
  const feed = useSurfaceFeed(surface) ?? loading;
  const isShown = useSnapshotValue((snapshot) => isSameSurface(surface, snapshot.surface));
  const thread = useSnapshotValue((snapshot) => snapshot.thread);
  const isReaderEnabled = useSnapshotValue(
    (snapshot) => !snapshot.preferences.disabledPlugins.includes("reader"),
  );
  const isReading = useReader();
  const isActive = useRouteValue((route) => isActiveSurface(route, surface)) && isShown;
  const selection = useSelection(surface);
  const pending = useRef(false);
  function loadMore() {
    if (!isActive || feed.status !== "ready" || pending.current) return;
    pending.current = true;
    void host.feed.loadMore().finally(() => {
      pending.current = false;
    });
  }
  const isLoading = feed.status === "loading" && !feed.entries.length;
  if (isReading && isActive && thread)
    return (
      <Suspense fallback={null}>
        <Reader posts={thread} />
      </Suspense>
    );
  return (
    <Screen
      title="Post"
      label="Post"
      actions={
        isActive && thread && isReaderEnabled ? (
          <Button variant="ghost" size="sm" onClick={host.reader.toggle}>
            Read as article
          </Button>
        ) : null
      }
    >
      <Feed
        label="Post"
        items={feed.entries}
        identify={identify}
        estimate={estimate}
        renderRow={renderRow}
        selected={isActive ? selection : null}
        isBusy={feed.status !== "ready"}
        isActive={isActive}
        onEndReached={loadMore}
      >
        {isLoading && (
          <div role="status">
            <span className="sr-only">Loading the post</span>
            {Array.from({ length: placeholders }, (_, position) => (
              <Placeholder key={position} position={position} />
            ))}
          </div>
        )}
        {feed.status === "ready" && !feed.entries.length && (
          <Empty
            icon={MessageSquareText}
            heading="A post and its replies"
            description="The post and the conversation under it will show up here."
          />
        )}
        {feed.status === "loadingMore" && (
          <div className="grid place-items-center py-space-8">
            <Spinner label="Loading more replies" />
          </div>
        )}
      </Feed>
    </Screen>
  );
}
