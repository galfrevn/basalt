import { feedOf, type Entry, type Feed as SurfaceFeed, type Surface } from "@basalt/sdk";
import { memo, useEffect, useRef, useState, type ReactNode } from "react";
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
import { classes } from "@/styles/classes";
import { iconSize, stroke } from "@/styles/icons";
import { isActiveSurface } from "@/timeline/activity";
import { Placeholder } from "@/timeline/placeholder";
import { PositionContext, useSurfacePosition } from "@/timeline/position";
import { Post } from "@/timeline/post";
import { Empty } from "./empty";
import { MediaFeed } from "./grid";
import { PersonRow } from "./person";
import { SurfaceTabs } from "./tabs";
import { Trends } from "./trends";
import { Icon } from "@/components/icon";
import { glyph } from "@/styles/glyphs";

type Search = Extract<Surface, { kind: "search" }>;

const loading: SurfaceFeed = { status: "loading", entries: [], filtered: [] };
const placeholders = 8;
const personRowHeight = 90;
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

function emptyState(tab: Search["tab"]): ReactNode {
  if (tab === "people")
    return (
      <Empty
        icon={glyph.people}
        heading="No people"
        description="Try other words or another tab."
      />
    );
  if (tab === "media")
    return (
      <Empty
        icon={glyph.picture}
        heading="No media"
        description="Try other words or another tab."
      />
    );
  return <Empty icon={glyph.search} heading="No results" description="Try other words." />;
}

function Results({ surface }: { surface: Search }) {
  const host = useHost();
  const feed = useSurfaceFeed(surface) ?? loading;
  const isAvailable = useSnapshotValue((snapshot) => feedOf(snapshot, surface) !== null);
  const isActive = useRouteValue((route) => isActiveSurface(route, surface)) && isAvailable;
  const selection = useSelection(surface);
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
      {feed.status === "ready" && !feed.entries.length && emptyState(surface.tab)}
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
    return <MediaFeed surface={surface} label="Search results" empty={emptyState("media")} />;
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

function useQueryDraft(surface: Search | null): [string, (value: string) => void] {
  const query = surface?.query ?? "";
  const [draft, setDraft] = useState(query);
  const [shown, setShown] = useState(query);
  if (shown !== query) {
    setShown(query);
    setDraft(query);
  }
  return [draft, setDraft];
}

function useFocusOnDemand() {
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
  return field;
}

function Field({ surface, isCompact = false }: { surface: Search | null; isCompact?: boolean }) {
  const host = useHost();
  const [draft, setDraft] = useQueryDraft(surface);
  const field = useFocusOnDemand();
  return (
    <form
      role="search"
      onSubmit={(event) => {
        event.preventDefault();
        const trimmed = draft.trim();
        if (trimmed) host.navigation.select({ kind: "search", query: trimmed, tab: "top" });
      }}
    >
      <label
        className={classes(
          "flex items-center bg-background",
          isCompact
            ? "box-content h-control w-title-field gap-space-2 rounded-control px-cozy shadow-ring"
            : "h-field gap-cozy rounded-panel px-space-3 shadow-ring focus-within:shadow-field-focus",
        )}
      >
        <Icon
          glyph={glyph.search}
          className="shrink-0 text-secondary"
          size={isCompact ? iconSize.item : iconSize.small}
          strokeWidth={stroke.regular}
          aria-hidden="true"
        />
        <input
          ref={field}
          className={classes(
            "min-w-0 flex-1 bg-transparent text-foreground outline-none [&::-webkit-search-cancel-button]:appearance-none placeholder:text-secondary",
            isCompact ? "text-sm" : "text-label",
          )}
          type="search"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder="Search posts and people"
          aria-label="Search posts and people"
          autoComplete="off"
          spellCheck={false}
        />
        {!isCompact && (
          <kbd className="flex h-hint shrink-0 items-center rounded-media-badge px-duration-inset font-mono text-badge text-muted shadow-ring">
            /
          </kbd>
        )}
      </label>
    </form>
  );
}

export const SearchScreen = memo(function SearchScreen({ surface }: { surface: Search | null }) {
  if (surface === null)
    return (
      <Screen title="Search" label="Search">
        <div className="flex flex-col gap-space-8 px-space-4 pt-space-6">
          <Field surface={null} />
          <Trends />
        </div>
      </Screen>
    );
  return (
    <Screen
      title="Search"
      label="Search results"
      leading={<Field surface={surface} isCompact />}
      actions={<SurfaceTabs surface={surface} label="Search results" />}
    >
      <Results surface={surface} />
    </Screen>
  );
});
