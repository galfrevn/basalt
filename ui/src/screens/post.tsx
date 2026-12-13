import {
  isSameSurface,
  type Entry,
  type Feed as SurfaceFeed,
  type PostEntry,
  type Surface,
} from "@basalt/sdk";
import { lazy, Suspense, useMemo, useState } from "react";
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
import { stroke } from "@/styles/icons";
import { isActiveSurface } from "@/timeline/activity";
import { FocalPost } from "@/timeline/focal";
import { Post } from "@/timeline/post";
import { Placeholder } from "@/timeline/placeholder";
import { previewHeight } from "@/timeline/preview";
import { createAnchor, ProgressBar, ProgressText } from "@/timeline/progress";
import { Empty } from "./empty";
import { createPager } from "@/host/pager";
import { Icon } from "@/components/icon";
import { glyph } from "@/styles/glyphs";

const Reader = lazy(() => import("./reader").then((screen) => ({ default: screen.Reader })));

const placeholders = 6;
const estimatedHeight = {
  base: 100,
  focal: 380,
  line: 22,
  charactersPerLine: 60,
  focalCharactersPerLine: 45,
  media: 300,
  focalMedia: 440,
  quote: 110,
  continuation: 28,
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
    previewHeight(post.preview) +
    (post.quote ? estimatedHeight.quote : 0) +
    (entry.line?.isCollapsed || entry.line?.hasMore ? estimatedHeight.continuation : 0)
  );
}

function focalOf(entries: readonly Entry[]): PostEntry | null {
  const focal = entries.find((entry) => entry.kind === "post" && entry.line?.isFocal);
  return focal?.kind === "post" ? focal : null;
}

function rendering(size: number) {
  return function renderRow(entry: Entry, row: FeedRow) {
    if (entry.kind !== "post") return null;
    const position = entry.line?.ordinal ?? row.position;
    const total = entry.line ? size : row.total;
    return entry.line?.isFocal === true ? (
      <FocalPost entry={entry} position={position} total={total} isSelected={row.isSelected} />
    ) : (
      <Post entry={entry} position={position} total={total} isSelected={row.isSelected} />
    );
  };
}

export function PostScreen({ surface }: { surface: Extract<Surface, { kind: "post" }> }) {
  const host = useHost();
  const feed = useSurfaceFeed(surface) ?? loading;
  const isShown = useSnapshotValue((snapshot) => isSameSurface(surface, snapshot.surface));
  const thread = useSnapshotValue((snapshot) => snapshot.thread);
  const isReaderEnabled = useSnapshotValue(
    (snapshot) => !snapshot.preferences.disabledPlugins.includes("reader"),
  );
  const isConversationEnabled = useSnapshotValue(
    (snapshot) => !snapshot.preferences.disabledPlugins.includes("conversation"),
  );
  const [anchor] = useState(createAnchor);
  const focal = useMemo(() => focalOf(feed.entries), [feed.entries]);
  const size = focal?.line ? focal.line.ordinal + focal.line.replies : -1;
  const renderRow = useMemo(() => rendering(size), [size]);
  const isReading = useReader();
  const isActive = useRouteValue((route) => isActiveSurface(route, surface)) && isShown;
  const selection = useSelection(surface);
  const [requestPage] = useState(() => createPager(() => host.feed.loadMore()));
  function loadMore() {
    if (isActive && feed.status === "ready") requestPage(feed.entries.length);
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
      crumbs={[
        { title: "Home", open: () => host.navigation.open({ kind: "home", tab: "forYou" }) },
      ]}
      actions={
        <div className="flex items-center gap-space-3">
          {isConversationEnabled && focal && (
            <ProgressText entries={feed.entries} focal={focal} anchor={anchor} />
          )}
          {isActive && thread && isReaderEnabled && (
            <button
              type="button"
              className="flex h-title-action shrink-0 cursor-pointer items-center gap-snug rounded-control px-cozy text-xs font-medium text-foreground shadow-ring transition-colors ease-standard hover:bg-surface-muted motion-reduce:transition-none"
              onClick={host.reader.toggle}
            >
              <Icon
                glyph={glyph.book}
                className="size-count"
                strokeWidth={stroke.regular}
                aria-hidden="true"
              />
              Read as article
            </button>
          )}
        </div>
      }
    >
      <div className="flex min-h-full flex-col">
        {isConversationEnabled && focal && (
          <ProgressBar entries={feed.entries} focal={focal} anchor={anchor} />
        )}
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
          onAnchorChange={anchor.report}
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
              icon={glyph.reply}
              heading="A post and its replies"
              description="The post and the conversation under it will show up here."
            />
          )}
          {feed.status === "loadingMore" && (
            <div className="grid max-w-reading place-items-center py-space-8">
              <Spinner label="Loading more replies" />
            </div>
          )}
        </Feed>
      </div>
    </Screen>
  );
}
