import type { Entry, Surface } from "@basalt/sdk";
import { History, Search, SearchX } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/arc/button/button";
import {
  Popover,
  PopoverClose,
  PopoverContent,
  PopoverTrigger,
} from "@/components/arc/popover/popover";
import type { FeedRow } from "@/components/feed/feed";
import { useHost, useSnapshotValue, useSurfaceFeed } from "@/host/context";
import { iconSize, stroke } from "@/styles/icons";
import { Timeline } from "@/timeline/timeline";
import { dayHeading, VisitRow } from "@/timeline/visit";
import { Empty } from "./empty";

type HistorySurface = Extract<Surface, { kind: "history" }>;

const emptyEntries: readonly Entry[] = [];
const filterDelay = 150;
const estimatedHeight = { post: 56, other: 54 };

function estimateVisit(entry: Entry): number {
  if (entry.kind !== "visit") return 0;
  const { kind } = entry.visit;
  return kind === "post" || kind === "article" ? estimatedHeight.post : estimatedHeight.other;
}

function usePaused(): boolean {
  return useSnapshotValue((snapshot) => snapshot.preferences.isHistoryPaused);
}

function Controls() {
  const host = useHost();
  const isPaused = usePaused();
  const [draft, setDraft] = useState(() => host.history.query);
  useEffect(() => {
    const delay = draft === host.history.query ? 0 : filterDelay;
    const timer = setTimeout(() => void host.history.filter(draft), delay);
    return () => clearTimeout(timer);
  }, [host, draft]);
  return (
    <div className="flex items-center gap-snug">
      <label className="flex h-search-bar w-60 items-center gap-space-2 rounded-control px-space-3 shadow-ring bg-surface-raised focus-within:shadow-notice-ring">
        <Search
          size={iconSize.action}
          strokeWidth={stroke.regular}
          className="text-secondary shrink-0"
          aria-hidden="true"
        />
        <input
          className="min-w-0 flex-1 border-0 bg-transparent text-sm text-foreground outline-none placeholder:text-muted"
          type="search"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder="Search history"
          aria-label="Search history"
          autoComplete="off"
          spellCheck={false}
        />
      </label>
      <Button variant="secondary" size="sm" onClick={() => void host.history.setPaused(!isPaused)}>
        {isPaused ? "Resume" : "Pause"}
      </Button>
      <Popover>
        <PopoverTrigger asChild>
          <Button variant="secondary" size="sm">
            Clear
          </Button>
        </PopoverTrigger>
        <PopoverContent
          align="end"
          className="flex w-choice flex-col gap-space-3 p-section shadow-floating"
        >
          <p className="text-sm leading-detail text-foreground">
            Remove every post, profile, search and article from history? This cannot be undone.
          </p>
          <div className="flex items-center justify-end gap-snug">
            <PopoverClose asChild>
              <Button variant="ghost" size="sm">
                Cancel
              </Button>
            </PopoverClose>
            <PopoverClose asChild>
              <Button variant="danger" size="sm" onClick={() => void host.history.clear()}>
                Clear history
              </Button>
            </PopoverClose>
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
}

function PausedNotice() {
  const isPaused = usePaused();
  if (!isPaused) return null;
  return (
    <div className="reading-padding py-space-2">
      <p className="text-sm text-secondary" role="status">
        History is paused. New visits are not recorded.
      </p>
    </div>
  );
}

function Nothing() {
  const host = useHost();
  const isPaused = usePaused();
  if (host.history.query.trim())
    return <Empty icon={SearchX} heading="No matches" description="Try other words." />;
  return (
    <Empty
      icon={History}
      heading="Nothing here yet"
      description={
        isPaused
          ? "Resume history to keep what you open."
          : "Posts, profiles, searches and articles you open will show up here."
      }
    />
  );
}

export function HistoryScreen({ surface }: { surface: HistorySurface }) {
  const entries = useSurfaceFeed(surface)?.entries ?? emptyEntries;
  const renderRow = useCallback(
    (entry: Entry, row: FeedRow) => {
      if (entry.kind !== "visit") return null;
      return (
        <VisitRow
          entry={entry}
          day={dayHeading(entries[row.position - 2], entry.visitedAt)}
          position={row.position}
          total={row.total}
          isSelected={row.isSelected}
        />
      );
    },
    [entries],
  );
  return (
    <Timeline
      surface={surface}
      title="History"
      actions={<Controls />}
      empty={<Nothing />}
      renderRow={renderRow}
      estimate={estimateVisit}
      isFocusRequired
      header={<PausedNotice />}
    />
  );
}
