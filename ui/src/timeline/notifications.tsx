import { feedOf, type Entry, type Feed as SurfaceFeed, type Surface } from "@basalt/sdk";
import { memo, useState, type ReactNode } from "react";
import { Feed, type FeedRow } from "@/components/feed/feed";
import { Spinner } from "@/components/spinner";
import {
  useHost,
  useRouteValue,
  useSelection,
  useSnapshotValue,
  useSurfaceFeed,
} from "@/host/context";
import { Screen } from "@/shell/screen";
import type { Crumb } from "@/shell/titlebar";
import { isActiveSurface } from "./activity";
import { NotificationRow } from "./notification";
import { Placeholder } from "./placeholder";
import { PositionContext, useSurfacePosition } from "./position";
import { Post } from "./post";
import { createPager } from "@/host/pager";

const placeholders = 8;
const estimatedHeight = { base: 78, preview: 25, post: 180 };

const loading: SurfaceFeed = { status: "loading", entries: [], filtered: [] };

function identify(entry: Entry): string {
  return entry.identifier;
}

function estimate(entry: Entry): number {
  if (entry.kind === "post") return estimatedHeight.post;
  if (entry.kind === "notification")
    return estimatedHeight.base + (entry.notification.post ? estimatedHeight.preview : 0);
  return 0;
}

function renderRow(entry: Entry, { position, total, isSelected }: FeedRow) {
  if (entry.kind === "notification")
    return (
      <NotificationRow entry={entry} position={position} total={total} isSelected={isSelected} />
    );
  if (entry.kind === "post")
    return <Post entry={entry} position={position} total={total} isSelected={isSelected} />;
  return null;
}

export const NotificationTimeline = memo(function NotificationTimeline({
  surface,
  title,
  label,
  crumbs,
  tabs,
  empty,
}: {
  surface: Surface;
  title: string;
  label?: string;
  crumbs?: readonly Crumb[];
  tabs?: ReactNode;
  empty: ReactNode;
}) {
  const host = useHost();
  const feed = useSurfaceFeed(surface) ?? loading;
  const isAvailable = useSnapshotValue((snapshot) => feedOf(snapshot, surface) !== null);
  const isActive = useRouteValue((route) => isActiveSurface(route, surface)) && isAvailable;
  const selection = useSelection(surface);
  const readingPosition = useSurfacePosition(surface);
  const [requestPage] = useState(() => createPager(() => host.feed.loadMore()));
  function loadMore() {
    if (isActive && feed.status === "ready") requestPage(feed.entries.length);
  }
  const isLoading = feed.status === "loading" && !feed.entries.length;
  const region = label ?? title;
  return (
    <Screen title={title} label={region} tabs={tabs} {...(crumbs ? { crumbs } : {})}>
      <PositionContext value={readingPosition}>
        <Feed
          label={region}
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
              <span className="sr-only">Loading notifications</span>
              {Array.from({ length: placeholders }, (_, position) => (
                <Placeholder key={position} position={position} />
              ))}
            </div>
          )}
          {feed.status === "ready" && !feed.entries.length && empty}
          {feed.status === "loadingMore" && (
            <div className="grid max-w-reading place-items-center py-space-8">
              <Spinner label="Loading more notifications" />
            </div>
          )}
        </Feed>
      </PositionContext>
    </Screen>
  );
});
