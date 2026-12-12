import { feedOf, type Entry, type Feed as SurfaceFeed, type Surface } from "@basalt/sdk";
import { Images, Play, Search, Users } from "lucide-react";
import { memo, useEffect, useRef, useState, type ReactNode } from "react";
import { Feed, type FeedRow } from "@/components/feed/feed";
import { SizedImage } from "@/components/image";
import { Spinner } from "@/components/spinner";
import {
  useHost,
  useRouteValue,
  useSelection,
  useSnapshotValue,
  useSurfaceFeed,
} from "@/host/context";
import { Screen } from "@/shell/screen";
import { iconSize, stroke } from "@/styles/icons";
import { columnWidth } from "@/styles/images";
import { isActiveSurface } from "@/timeline/activity";
import { Placeholder } from "@/timeline/placeholder";
import { openPhotoLabel, Photo } from "@/timeline/photo";
import { PositionContext, useSurfacePosition } from "@/timeline/position";
import { Post } from "@/timeline/post";
import { coverLength } from "@/timeline/slot";
import { Empty } from "./empty";
import { PersonRow } from "./person";
import { SurfaceTabs } from "./tabs";
import { Trends } from "./trends";

type Search = Extract<Surface, { kind: "search" }>;
type PostItem = Extract<Entry, { kind: "post" }>;

const loading: SurfaceFeed = { status: "loading", entries: [], filtered: [] };
const placeholders = 8;
const columns = 3;
const gridRowHeight = 200;
const personRowHeight = 120;
const estimatedHeight = { base: 100, line: 20, charactersPerLine: 60, media: 300, quote: 110 };

function postEstimate(entry: Entry): number {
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

function entryIdentifier(entry: Entry): string {
  return entry.identifier;
}

function renderPost(entry: Entry, row: FeedRow): ReactNode {
  return entry.kind === "post" ? (
    <Post entry={entry} position={row.position} total={row.total} isSelected={row.isSelected} />
  ) : null;
}

function renderPerson(entry: Entry, row: FeedRow): ReactNode {
  return entry.kind === "person" ? (
    <PersonRow
      entry={entry}
      position={row.position}
      total={row.total}
      isSelected={row.isSelected}
    />
  ) : null;
}

function gridRows(entries: Entry[]): PostItem[][] {
  const posts = entries.filter((entry): entry is PostItem => entry.kind === "post");
  const rows: PostItem[][] = [];
  for (let position = 0; position < posts.length; position += columns)
    rows.push(posts.slice(position, position + columns));
  return rows;
}

function gridIdentifier(row: PostItem[]): string {
  return row[0]?.identifier ?? "";
}

function gridSelectionIndex(rows: readonly PostItem[][], selected: string): number {
  return rows.findIndex((row) => row.some((post) => post.identifier === selected));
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
      className="relative aspect-square cursor-pointer overflow-hidden bg-surface-muted focus-visible:outline-2 [--focus-outline-offset:var(--focus-outline-inset)] focus-visible:outline-accent-strong"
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
        <Photo photo={media} size={size} />
      ) : (
        <>
          <SizedImage
            className="absolute inset-0 size-full object-cover"
            address={media.poster}
            size={size}
            alt=""
          />
          <span
            className="absolute top-space-2 right-space-2 grid size-space-8 place-items-center rounded-pill bg-overlay text-overlay-foreground"
            aria-hidden="true"
          >
            <Play size={iconSize.small} fill="currentColor" strokeWidth={0} />
          </span>
        </>
      )}
      {isSelected && (
        <span
          className="pointer-events-none absolute inset-0 ring-2 ring-inset ring-accent-strong"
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
  row: PostItem[];
  selected: string | null;
}) {
  const cellWidth = useSnapshotValue(
    (snapshot) => columnWidth[snapshot.preferences.layout.width] / columns,
  );
  return (
    <div className="grid max-w-column grid-cols-3 gap-media-gap p-media-gap">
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

function emptyState(tab: Search["tab"]): ReactNode {
  if (tab === "people")
    return <Empty icon={Users} heading="No people" description="Try other words or another tab." />;
  if (tab === "media")
    return <Empty icon={Images} heading="No media" description="Try other words or another tab." />;
  return <Empty icon={Search} heading="No results" description="Try other words." />;
}

function Results({ surface }: { surface: Search }) {
  const host = useHost();
  const feed = useSurfaceFeed(surface) ?? loading;
  const isAvailable = useSnapshotValue((snapshot) => feedOf(snapshot, surface) !== null);
  const isActive = useRouteValue((route) => isActiveSurface(route, surface)) && isAvailable;
  const selection = useSelection(surface);
  const [grid, setGrid] = useState<{
    entries: Entry[] | null;
    tab: Search["tab"] | null;
    rows: PostItem[][];
  }>({ entries: null, tab: null, rows: [] });
  if (grid.entries !== feed.entries || grid.tab !== surface.tab) {
    const next = surface.tab === "media" ? gridRows(feed.entries) : [];
    const rows = next.map((row, index) => {
      const previous = grid.rows[index];
      return previous &&
        previous.length === row.length &&
        previous.every((post, position) => post === row[position])
        ? previous
        : row;
    });
    setGrid({ entries: feed.entries, tab: surface.tab, rows });
  }
  const rows = grid.rows;
  const items = surface.tab === "media" ? rows : feed.entries;
  const readingPosition = useSurfacePosition(surface);
  function loadMore() {
    if (!isActive || feed.status !== "ready") return;
    void host.feed.loadMore();
  }
  const isLoading = feed.status === "loading" && !feed.entries.length;
  const children = (
    <>
      {isLoading && (
        <div role="status">
          <span className="sr-only">Loading results</span>
          {Array.from({ length: placeholders }, (_, position) => (
            <Placeholder key={position} position={position} />
          ))}
        </div>
      )}
      {feed.status === "ready" && !items.length && emptyState(surface.tab)}
      {feed.status === "loadingMore" && (
        <div className="grid max-w-reading place-items-center py-space-8">
          <Spinner label="Loading more results" />
        </div>
      )}
    </>
  );
  const shared = {
    label: "Search results",
    selected: isActive ? selection : null,
    isBusy: feed.status !== "ready",
    isActive,
    isEndEnabled: isActive,
    onEndReached: loadMore,
    children,
  };
  if (surface.tab === "media")
    return (
      <Feed
        items={rows}
        identify={gridIdentifier}
        estimate={() => gridRowHeight}
        renderRow={(row, state) => (
          <GridRow row={row} selected={state.isSelected ? selection : null} />
        )}
        selectionIndex={gridSelectionIndex}
        entryCount={feed.entries.length}
        {...shared}
      />
    );
  return (
    <PositionContext value={readingPosition}>
      {surface.tab === "people" ? (
        <Feed
          items={feed.entries}
          identify={entryIdentifier}
          estimate={() => personRowHeight}
          renderRow={renderPerson}
          {...shared}
        />
      ) : (
        <Feed
          items={feed.entries}
          identify={entryIdentifier}
          estimate={postEstimate}
          renderRow={renderPost}
          {...shared}
        />
      )}
    </PositionContext>
  );
}

function Field({ surface }: { surface: Search | null }) {
  const host = useHost();
  const query = surface?.query ?? "";
  const [draft, setDraft] = useState(query);
  const [shown, setShown] = useState(query);
  if (shown !== query) {
    setShown(query);
    setDraft(query);
  }
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const node = field.current;
    if (!node) return;
    const focus = () => {
      if (!document.documentElement.hasAttribute("data-focus-search")) return;
      delete document.documentElement.dataset.focusSearch;
      node.focus();
      node.select();
    };
    focus();
    window.addEventListener("basalt:focus-search", focus);
    return () => window.removeEventListener("basalt:focus-search", focus);
  }, []);
  function submit() {
    const trimmed = draft.trim();
    if (!trimmed) return;
    host.navigation.select({ kind: "search", query: trimmed, tab: "top" });
  }
  return (
    <form
      className="reading-padding pb-space-2"
      role="search"
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <div className="flex h-row items-center gap-space-2 rounded-control border border-border bg-surface-muted px-space-3 focus-within:border-accent">
        <Search
          size={iconSize.small}
          strokeWidth={stroke.regular}
          className="text-muted"
          aria-hidden="true"
        />
        <input
          ref={field}
          className="min-w-0 flex-1 bg-transparent text-base text-foreground outline-none placeholder:text-muted"
          type="search"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder="Search posts and people"
          aria-label="Search posts and people"
          autoComplete="off"
          spellCheck={false}
        />
      </div>
    </form>
  );
}

function Header({ surface }: { surface: Search | null }) {
  return (
    <div className="flex flex-col">
      <Field surface={surface} />
      {surface && <SurfaceTabs surface={surface} label="Search results" />}
    </div>
  );
}

export const SearchScreen = memo(function SearchScreen({ surface }: { surface: Search | null }) {
  const isTrendingActive = useRouteValue(
    (route) => route.destination === "search" && route.stack.length === 0,
  );
  return (
    <Screen title="Search" label="Search" tabs={<Header surface={surface} />}>
      {surface === null ? (
        <Feed
          label="Trending"
          items={[]}
          identify={entryIdentifier}
          estimate={postEstimate}
          renderRow={renderPost}
          selected={null}
          isBusy={false}
          isActive={isTrendingActive}
          isEndEnabled={false}
          onEndReached={() => {}}
          header={<Trends />}
        />
      ) : (
        <Results surface={surface} />
      )}
    </Screen>
  );
});
