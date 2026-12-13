import { feedOf, type Entry, type Feed as SurfaceFeed, type Surface } from "@basalt/sdk";
import { memo, useState, type ReactNode } from "react";
import { Feed } from "@/components/feed/feed";
import { SizedImage } from "@/components/image";
import { Spinner } from "@/components/spinner";
import {
  useHost,
  useRouteValue,
  useSelection,
  useSnapshotValue,
  useSurfaceFeed,
} from "@/host/context";
import { iconSize } from "@/styles/icons";
import { columnWidth } from "@/styles/images";
import { isActiveSurface } from "@/timeline/activity";
import { openPhotoLabel } from "@/timeline/photo";
import { Placeholder } from "@/timeline/placeholder";
import { coverLength } from "@/timeline/slot";
import { Icon } from "@/components/icon";
import { glyph } from "@/styles/glyphs";

type PostItem = Extract<Entry, { kind: "post" }>;

const columns = 3;
const secondsPerMinute = 60;
const secondsPerHour = 3600;
const placeholders = 8;
const gridRowHeight = 200;
const loading: SurfaceFeed = { status: "loading", entries: [], filtered: [] };

export function videoLength(seconds: number): string {
  const minutes = Math.floor((seconds % secondsPerHour) / secondsPerMinute);
  const rest = String(seconds % secondsPerMinute).padStart(2, "0");
  if (seconds < secondsPerHour) return `${minutes}:${rest}`;
  return `${Math.floor(seconds / secondsPerHour)}:${String(minutes).padStart(2, "0")}:${rest}`;
}

function gridRows(entries: readonly Entry[]): PostItem[][] {
  const posts = entries.filter(
    (entry): entry is PostItem => entry.kind === "post" && entry.post.media.length > 0,
  );
  const rows: PostItem[][] = [];
  for (let position = 0; position < posts.length; position += columns)
    rows.push(posts.slice(position, position + columns));
  return rows;
}

function gridIdentifier(row: readonly PostItem[]): string {
  return row[0]?.identifier ?? "";
}

function gridSelectionIndex(rows: readonly PostItem[][], selected: string): number {
  return rows.findIndex((row) => row.some((post) => post.identifier === selected));
}

function keepGridRows(previous: readonly PostItem[][], next: PostItem[][]): PostItem[][] {
  return next.map((row, index) => {
    const kept = previous[index];
    return kept && kept.length === row.length && kept.every((post, place) => post === row[place])
      ? kept
      : row;
  });
}

const GridCell = memo(function GridCell({
  post,
  cellWidth,
  isSelected,
}: {
  post: PostItem;
  cellWidth: number;
  isSelected: boolean;
}) {
  const host = useHost();
  const media = post.post.media[0];
  if (!media) return null;
  const size = coverLength({ width: cellWidth, height: cellWidth }, media);
  return (
    <button
      className="relative aspect-square cursor-pointer overflow-hidden bg-surface-muted [--focus-outline-offset:var(--focus-outline-inset)] focus-visible:outline-2 focus-visible:outline-accent-strong"
      type="button"
      aria-label={
        media.kind === "photo" ? openPhotoLabel(media) : `Open the post by ${post.post.author.name}`
      }
      aria-current={isSelected || undefined}
      data-selected={isSelected || undefined}
      onClick={(event) => {
        host.selection.set(post.identifier);
        if (media.kind === "photo") {
          event.currentTarget.focus();
          host.media.open(post.post.media, 0);
        } else host.navigation.open({ kind: "post", identifier: post.post.identifier });
      }}
    >
      {media.kind === "photo" ? (
        <SizedImage
          className="absolute inset-0 size-full object-cover"
          address={media.original}
          size={size}
          alt={media.description ?? "Image"}
        />
      ) : (
        <>
          <SizedImage
            className="absolute inset-0 size-full object-cover"
            address={media.poster}
            size={size}
            alt=""
          />
          {media.durationSeconds === null ? (
            <span
              className="absolute top-space-2 right-space-2 grid size-space-8 place-items-center rounded-pill bg-overlay text-overlay-foreground"
              aria-hidden="true"
            >
              <Icon glyph={glyph.play} size={iconSize.small} fill="currentColor" strokeWidth={0} />
            </span>
          ) : (
            <span
              className="absolute bottom-media-duration left-media-duration rounded-media-badge bg-overlay px-duration-inset py-divider text-badge font-semibold tabular-nums text-overlay-foreground"
              aria-hidden="true"
            >
              {videoLength(media.durationSeconds)}
            </span>
          )}
        </>
      )}
      {isSelected && (
        <span
          className="pointer-events-none absolute inset-0 ring-2 ring-accent-strong ring-inset"
          aria-hidden="true"
        />
      )}
    </button>
  );
});

const GridRow = memo(function GridRow({
  row,
  selected,
}: {
  row: readonly PostItem[];
  selected: string | null;
}) {
  const cellWidth = useSnapshotValue(
    (snapshot) => columnWidth[snapshot.preferences.layout.width] / columns,
  );
  return (
    <div className="grid grid-cols-3 gap-media-gap pb-media-gap">
      {row.map((post) => (
        <GridCell
          key={post.identifier}
          post={post}
          cellWidth={cellWidth}
          isSelected={post.identifier === selected}
        />
      ))}
    </div>
  );
});

export function MediaFeed({
  surface,
  label,
  header = null,
  empty,
}: {
  surface: Surface;
  label: string;
  header?: ReactNode;
  empty: ReactNode;
}) {
  const host = useHost();
  const feed = useSurfaceFeed(surface) ?? loading;
  const isAvailable = useSnapshotValue((snapshot) => feedOf(snapshot, surface) !== null);
  const isActive = useRouteValue((route) => isActiveSurface(route, surface)) && isAvailable;
  const selection = useSelection(surface);
  const [laidOut, setLaidOut] = useState<{ entries: readonly Entry[]; rows: PostItem[][] }>({
    entries: [],
    rows: [],
  });
  if (laidOut.entries !== feed.entries)
    setLaidOut({
      entries: feed.entries,
      rows: keepGridRows(laidOut.rows, gridRows(feed.entries)),
    });
  const rows = laidOut.entries === feed.entries ? laidOut.rows : [];
  return (
    <Feed
      label={label}
      items={rows}
      identify={gridIdentifier}
      estimate={() => gridRowHeight}
      renderRow={(row, state) => (
        <GridRow row={row} selected={state.isSelected ? selection : null} />
      )}
      selectionIndex={gridSelectionIndex}
      entryCount={feed.entries.length}
      selected={isActive ? selection : null}
      isBusy={feed.status !== "ready"}
      isActive={isActive}
      isEndEnabled={isActive}
      onEndReached={() => {
        if (isActive && feed.status === "ready") void host.feed.loadMore();
      }}
      header={header}
    >
      {feed.status === "loading" && !feed.entries.length && (
        <div role="status">
          <span className="sr-only">Loading media</span>
          {Array.from({ length: placeholders }, (_, position) => (
            <Placeholder key={position} position={position} />
          ))}
        </div>
      )}
      {feed.status === "ready" && !rows.length && empty}
      {feed.status === "loadingMore" && (
        <div className="grid place-items-center py-space-8">
          <Spinner label="Loading more media" />
        </div>
      )}
    </Feed>
  );
}
