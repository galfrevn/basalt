import { isSameSurface, type Entry, type Feed as SurfaceFeed, type Surface } from "@basalt/sdk";
import { memo, useEffect, useEffectEvent, useMemo, useRef, type ReactNode } from "react";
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
import { Screen } from "@/shell/screen";
import { isActiveSurface } from "./activity";
import { Notice } from "./notice";
import { Placeholder } from "./placeholder";
import { Post } from "./post";
import { PositionContext } from "./position";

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
      total + ("text" in fragment ? fragment.text.length : fragment.target.length),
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

let compactRowHeight: number | null = null;

function compactHeight(): number {
  if (compactRowHeight !== null) return compactRowHeight;
  if (typeof document === "undefined") return estimatedHeight.base;
  const token = getComputedStyle(document.documentElement).getPropertyValue("--compact-row");
  compactRowHeight = Number.parseFloat(token) || estimatedHeight.base;
  return compactRowHeight;
}

function renderPost(entry: Entry, { position, total, isSelected }: FeedRow) {
  return entry.kind === "post" ? (
    <Post entry={entry} position={position} total={total} isSelected={isSelected} />
  ) : null;
}

function renderCompactPost(entry: Entry, { position, total, isSelected }: FeedRow) {
  return entry.kind === "post" ? (
    <Post entry={entry} position={position} total={total} isSelected={isSelected} isCompact />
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
  notice = false,
}: {
  surface: Surface;
  title: string;
  tabs?: ReactNode;
  empty: ReactNode;
  header?: ReactNode;
  renderRow?: (entry: Entry, row: FeedRow) => ReactNode;
  estimate?: (entry: Entry) => number;
  isFocusRequired?: boolean;
  notice?: boolean;
}) {
  const host = useHost();
  const feed = useSurfaceFeed(surface) ?? loading;
  const density = useSnapshotValue((snapshot) => snapshot.preferences.layout.density);
  const isCompact = density === "compact" && renderRow === renderPost;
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
  const restore = useSnapshotValue((snapshot) =>
    isSameSurface(snapshot.surface, surface) ? snapshot.restorePosition : null,
  );
  const readingPosition = useMemo(
    () =>
      surface.kind === "home"
        ? {
            restore: restore ? { key: restore.identifier, offset: restore.offset } : null,
            report: (rows: readonly { key: string; offset: number }[]) => {
              void host.transport.rememberPosition(
                surface,
                rows.map(({ key, offset }) => ({ identifier: key, offset })),
              );
            },
            acknowledge: () => {
              void host.transport.acknowledgeRestore(surface);
            },
          }
        : null,
    [surface, restore, host],
  );
  const pending = useRef(false);
  function loadMore() {
    if (!isActive || feed.status !== "ready" || pending.current) return;
    pending.current = true;
    void host.feed.loadMore().finally(() => {
      pending.current = false;
    });
  }
  const reportAnchor = useEffectEvent((anchor: FeedAnchor) => {
    host.notice.report({ surface, ...anchor });
  });
  const isLoading = feed.status === "loading" && !feed.entries.length;
  const hasNotice = notice && isActive && unseen.count > 0;
  useEffect(() => {
    if (
      !import.meta.env.DEV ||
      !isActive ||
      !feed.entries.some((entry) => entry.kind === "post") ||
      performance.getEntriesByName("preview-start").length === 0 ||
      performance.getEntriesByName("preview-first-post").length > 0
    )
      return;
    let second = 0;
    const first = requestAnimationFrame(() => {
      second = requestAnimationFrame(() => {
        if (performance.getEntriesByName("preview-first-post").length > 0) return;
        performance.mark("preview-first-post");
        performance.measure("preview-startup", "preview-start", "preview-first-post");
      });
    });
    return () => {
      cancelAnimationFrame(first);
      cancelAnimationFrame(second);
    };
  }, [feed.entries, isActive]);
  return (
    <Screen
      title={title}
      label={title}
      tabs={tabs}
      notice={hasNotice ? <Notice unseen={unseen} /> : null}
    >
      {notice && (
        <span className="sr-only" role="status">
          {hasNotice ? "New posts are available" : ""}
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
            <div className="grid place-items-center py-space-8">
              <Spinner label="Loading more posts" />
            </div>
          )}
        </Feed>
      </PositionContext>
    </Screen>
  );
});
