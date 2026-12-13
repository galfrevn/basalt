import type { Entry, Feed as SurfaceFeed, Surface } from "@basalt/sdk";
import { memo, useEffect, useEffectEvent, useMemo, useState, type ReactNode } from "react";
import { Feed, type FeedAnchor, type FeedRow } from "@/components/feed/feed";
import { Spinner } from "@/components/spinner";
import {
  useHost,
  useSelection,
  useRouteValue,
  useSnapshotValue,
  useSurfaceFeed,
  useUnseen,
} from "@/host/context";
import { createPager } from "@/host/pager";
import { isFirstPostReported, reportFirstPost } from "@/host/startup";
import { Screen } from "@/shell/screen";
import type { Crumb } from "@/shell/titlebar";
import { columnWidth } from "@/styles/images";
import { isActiveSurface } from "./activity";
import { CatchingUp, Notice } from "./notice";
import { Placeholder } from "./placeholder";
import { HiddenRow } from "./hidden";
import { Post } from "./post";
import { PositionContext, useSurfacePosition } from "./position";
import { postSources } from "./sources";
import { previewHeight } from "./preview";

const placeholders = 8;
const estimatedHeight = {
  base: 100,
  line: 20,
  charactersPerLine: 60,
  media: 300,
  quote: 110,
  hidden: 45,
};

const loading: SurfaceFeed = { status: "loading", entries: [], filtered: [] };

function identify(entry: Entry): string {
  return entry.identifier;
}

export function estimatePost(entry: Entry): number {
  if (entry.kind === "hidden") return estimatedHeight.hidden;
  if (entry.kind !== "post") return 0;
  const { post, repostedBy } = entry;
  const characters = post.text.reduce(
    (total, fragment) =>
      total + ("text" in fragment ? fragment.text.length : fragment.target.length),
    0,
  );
  return (
    estimatedHeight.base +
    (repostedBy ? estimatedHeight.line : 0) +
    Math.ceil(characters / estimatedHeight.charactersPerLine) * estimatedHeight.line +
    (post.media.length ? estimatedHeight.media : 0) +
    previewHeight(post.preview) +
    (post.quote ? estimatedHeight.quote : 0)
  );
}

let compactRowHeight: number | null = null;

function compactHeight(): number {
  if (compactRowHeight !== null) return compactRowHeight;
  if (typeof document === "undefined") return estimatedHeight.base;
  const token = getComputedStyle(document.documentElement).getPropertyValue("--compact-row");
  compactRowHeight = Number.parseFloat(token) || estimatedHeight.base;
  return compactRowHeight;
}

function renderPost(entry: Entry, row: FeedRow): ReactNode {
  const { position, total, isSelected } = row;
  if (entry.kind === "hidden")
    return <HiddenRow hidden={entry}>{renderPost(entry.entry, row)}</HiddenRow>;
  return entry.kind === "post" ? (
    <Post entry={entry} position={position} total={total} isSelected={isSelected} />
  ) : null;
}

function renderCompactPost(entry: Entry, row: FeedRow): ReactNode {
  const { position, total, isSelected } = row;
  if (entry.kind === "hidden")
    return <HiddenRow hidden={entry}>{renderCompactPost(entry.entry, row)}</HiddenRow>;
  return entry.kind === "post" ? (
    <Post entry={entry} position={position} total={total} isSelected={isSelected} isCompact />
  ) : null;
}

export const Timeline = memo(function Timeline({
  surface,
  title,
  crumbs,
  subtitle,
  tabs,
  empty,
  header = null,
  renderRow = renderPost,
  estimate = estimatePost,
  isFocusRequired = false,
  notice = false,
  actions = null,
}: {
  surface: Surface;
  title: string;
  crumbs?: readonly Crumb[];
  subtitle?: string;
  tabs?: ReactNode;
  empty: ReactNode;
  header?: ReactNode;
  renderRow?: (entry: Entry, row: FeedRow) => ReactNode;
  estimate?: (entry: Entry) => number;
  isFocusRequired?: boolean;
  notice?: boolean;
  actions?: ReactNode;
}) {
  const host = useHost();
  const feed = useSurfaceFeed(surface) ?? loading;
  const density = useSnapshotValue((snapshot) => snapshot.preferences.layout.density);
  const isPostRow = renderRow === renderPost;
  const isCompact = density === "compact" && isPostRow;
  const width = useSnapshotValue((snapshot) => columnWidth[snapshot.preferences.layout.width]);
  const images = useMemo(
    () =>
      isPostRow
        ? (entry: Entry) =>
            entry.kind === "post"
              ? postSources(
                  entry.post,
                  width,
                  isCompact && !host.selection.isExpanded(entry.identifier),
                  host.transport.image,
                )
              : []
        : null,
    [isPostRow, isCompact, width, host],
  );
  const estimateRow = useMemo(
    () =>
      isCompact
        ? (entry: Entry) =>
            entry.kind === "post" && !host.selection.isExpanded(entry.identifier)
              ? compactHeight()
              : estimate(entry)
        : estimate,
    [isCompact, estimate, host],
  );
  const isActive = useRouteValue((route) => isActiveSurface(route, surface));
  const selection = useSelection(surface);
  const unseen = useUnseen();
  const readingPosition = useSurfacePosition(surface);
  const [requestPage] = useState(() => createPager(() => host.feed.loadMore()));
  function loadMore() {
    if (isActive && feed.status === "ready") requestPage(feed.entries.length);
  }
  const reportAnchor = useEffectEvent((anchor: FeedAnchor) => {
    host.notice.report({ surface, ...anchor });
  });
  const isLoading = feed.status === "loading" && !feed.entries.length;
  const hasNotice = notice && isActive && unseen.count > 0;
  const isCatchingUp = notice && isActive && feed.status === "cached" && !hasNotice;
  useEffect(() => {
    if (!isActive || isFirstPostReported() || !feed.entries.some((entry) => entry.kind === "post"))
      return;
    let second = 0;
    const first = requestAnimationFrame(() => {
      second = requestAnimationFrame(() => reportFirstPost(host.transport));
    });
    return () => {
      cancelAnimationFrame(first);
      cancelAnimationFrame(second);
    };
  }, [feed.entries, isActive, host]);
  return (
    <Screen
      title={title}
      label={title}
      {...(crumbs ? { crumbs } : {})}
      {...(subtitle ? { subtitle } : {})}
      tabs={tabs}
      actions={actions}
      notice={hasNotice ? <Notice unseen={unseen} /> : isCatchingUp ? <CatchingUp /> : null}
    >
      {notice && (
        <span className="sr-only" role="status">
          {hasNotice
            ? "New posts are available"
            : isCatchingUp
              ? "Showing your last home feed while newer posts load"
              : ""}
        </span>
      )}
      <PositionContext value={readingPosition}>
        <Feed
          key={density}
          label={title}
          items={feed.entries}
          identify={identify}
          estimate={estimateRow}
          renderRow={isCompact ? renderCompactPost : renderRow}
          {...(images ? { images } : {})}
          selected={selection}
          isBusy={feed.status !== "ready"}
          isActive={isActive}
          onEndReached={loadMore}
          header={header}
          isFocusRequired={isFocusRequired}
          {...(notice ? { onAnchorChange: reportAnchor } : {})}
        >
          {isLoading && (
            <div role="status">
              <span className="sr-only">Loading posts</span>
              {Array.from({ length: placeholders }, (_, position) => (
                <Placeholder key={position} position={position} />
              ))}
            </div>
          )}
          {feed.status === "ready" && !feed.entries.length && empty}
          {feed.status === "loadingMore" && (
            <div className="grid max-w-reading place-items-center py-space-8">
              <Spinner label="Loading more posts" />
            </div>
          )}
        </Feed>
      </PositionContext>
    </Screen>
  );
});
