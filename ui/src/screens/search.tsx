import { isSameSurface, type Entry, type Feed as SurfaceFeed, type Surface } from "@basalt/sdk";
import { Images, Play, Search, Users } from "lucide-react";
import { memo, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Feed, type FeedRow } from "@/components/feed/feed";
import { Spinner } from "@/components/spinner";
import { useHost, useSelection, useSnapshotValue, useSurfaceFeed } from "@/host/context";
import { Screen } from "@/shell/screen";
import { iconSize, stroke } from "@/styles/icons";
import { Placeholder } from "@/timeline/placeholder";
import { Photo } from "@/timeline/photo";
import { Post } from "@/timeline/post";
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

function entryIdentifier(entry: Entry): string {
  return entry.identifier;
}

function renderPost(entry: Entry, row: FeedRow): ReactNode {
  return entry.kind === "post" ? (
    <Post entry={entry} position={row.position} total={row.total} isSelected={row.isSelected} />
  ) : null;
}

function renderPerson(entry: Entry, row: FeedRow): ReactNode {
  return entry.kind === "person" ? <PersonRow entry={entry} isSelected={row.isSelected} /> : null;
}

function gridRows(entries: Entry[]): PostItem[][] {
  const posts = entries.filter(
    (entry): entry is PostItem => entry.kind === "post" && entry.post.media.length > 0,
  );
  const rows: PostItem[][] = [];
  for (let position = 0; position < posts.length; position += columns)
    rows.push(posts.slice(position, position + columns));
  return rows;
}

function gridIdentifier(row: PostItem[]): string {
  return row[0]?.identifier ?? "";
}

function GridCell({ post }: { post: PostItem }) {
  const host = useHost();
  const media = post.post.media[0];
  if (!media) return null;
  return (
    <button
      className="relative aspect-square cursor-pointer overflow-hidden bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent-strong"
      type="button"
      aria-label={`Open the post by ${post.post.author.name}`}
      onClick={() => host.navigation.open({ kind: "post", identifier: post.post.identifier })}
    >
      {media.kind === "photo" ? (
        <Photo photo={media} />
      ) : (
        <>
          <img
            className="absolute inset-0 size-full object-cover"
            src={media.poster}
            alt=""
            loading="lazy"
            decoding="async"
            draggable={false}
          />
          <span
            className="absolute top-space-2 right-space-2 grid size-space-8 place-items-center rounded-pill bg-overlay text-overlay-foreground"
            aria-hidden="true"
          >
            <Play size={iconSize.small} fill="currentColor" strokeWidth={0} />
          </span>
        </>
      )}
    </button>
  );
}

function renderGridRow(row: PostItem[]): ReactNode {
  return (
    <div className="grid grid-cols-3 gap-media-gap p-media-gap">
      {row.map((post) => (
        <GridCell key={post.identifier} post={post} />
      ))}
    </div>
  );
}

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
  const isActive = useSnapshotValue((snapshot) => isSameSurface(surface, snapshot.surface));
  const selection = useSelection();
  const pending = useRef(false);
  const rows = useMemo(
    () => (surface.tab === "media" ? gridRows(feed.entries) : []),
    [feed.entries, surface.tab],
  );
  const items = surface.tab === "media" ? rows : feed.entries;
  function loadMore() {
    if (!isActive || feed.status !== "ready" || pending.current) return;
    pending.current = true;
    void host.feed.loadMore().finally(() => {
      pending.current = false;
    });
  }
  const isLoading = feed.status === "loading" && !feed.entries.length;
  const children = (
    <>
      {isLoading && (
        <div role="status" aria-label="Loading results">
          {Array.from({ length: placeholders }, (_, position) => (
            <Placeholder key={position} position={position} />
          ))}
        </div>
      )}
      {feed.status === "ready" && !items.length && emptyState(surface.tab)}
      {feed.status === "loadingMore" && (
        <div className="grid place-items-center py-space-8">
          <Spinner label="Loading more results" />
        </div>
      )}
    </>
  );
  const shared = {
    label: "Search results",
    selected: isActive ? selection : null,
    isBusy: feed.status !== "ready",
    onEndReached: loadMore,
    children,
  };
  if (surface.tab === "media")
    return (
      <Feed
        items={rows}
        identify={gridIdentifier}
        estimate={() => gridRowHeight}
        renderRow={renderGridRow}
        {...shared}
        selected={null}
      />
    );
  if (surface.tab === "people")
    return (
      <Feed
        items={feed.entries}
        identify={entryIdentifier}
        estimate={() => personRowHeight}
        renderRow={renderPerson}
        {...shared}
      />
    );
  return (
    <Feed
      items={feed.entries}
      identify={entryIdentifier}
      estimate={postEstimate}
      renderRow={renderPost}
      {...shared}
    />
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
      className="px-space-4 pb-space-2"
      role="search"
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <div className="flex h-control items-center gap-space-2 rounded-control border border-border bg-surface-muted px-space-3 focus-within:border-accent">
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
  return (
    <Screen title="Search" label="Search" tabs={<Header surface={surface} />}>
      {surface === null ? <Trends /> : <Results surface={surface} />}
    </Screen>
  );
});
