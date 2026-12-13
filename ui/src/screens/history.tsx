import type { Entry, Surface } from "@basalt/sdk";
import { useCallback, useEffect, useState } from "react";
import {
  Popover,
  PopoverClose,
  PopoverContent,
  PopoverTrigger,
} from "@/components/arc/popover/popover";
import type { FeedRow } from "@/components/feed/feed";
import { useHost, useSnapshotValue, useSurfaceFeed } from "@/host/context";
import { classes } from "@/styles/classes";
import { iconSize, stroke } from "@/styles/icons";
import { Timeline } from "@/timeline/timeline";
import { dayHeading, VisitRow } from "@/timeline/visit";
import { Empty } from "./empty";
import { Icon } from "@/components/icon";
import { glyph } from "@/styles/glyphs";

type HistorySurface = Extract<Surface, { kind: "history" }>;

const emptyEntries: readonly Entry[] = [];
const filterDelay = 150;
const visitHeight = 53;
const control =
  "flex h-action cursor-pointer items-center rounded-control px-space-3 text-xs font-medium text-foreground shadow-ring transition-colors ease-standard hover:bg-control-hover motion-reduce:transition-none";

function estimateVisit(entry: Entry): number {
  return entry.kind === "visit" ? visitHeight : 0;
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
    <div className="flex items-center gap-cozy">
      <label className="flex h-action w-65 items-center gap-space-2 rounded-control px-cozy shadow-ring bg-surface-raised focus-within:shadow-field-focus">
        <Icon
          glyph={glyph.search}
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
      <button
        className={classes(control, "pressable")}
        type="button"
        onClick={() => void host.history.setPaused(!isPaused)}
      >
        {isPaused ? "Resume" : "Pause"}
      </button>
      <Popover>
        <PopoverTrigger className={classes(control, "data-[state=open]:bg-background")}>
          Clear
        </PopoverTrigger>
        <PopoverContent align="end" className="flex w-confirm flex-col gap-space-3 shadow-floating">
          <p className="text-sm leading-detail text-foreground">
            Remove every post, profile, search and article from history? This cannot be undone.
          </p>
          <div className="flex items-center justify-end gap-snug">
            <PopoverClose className="pressable flex h-action cursor-pointer items-center rounded-control px-space-3 text-xs font-medium text-secondary transition-colors ease-standard hover:text-foreground motion-reduce:transition-none">
              Cancel
            </PopoverClose>
            <PopoverClose
              className="pressable flex h-action cursor-pointer items-center rounded-control bg-danger-strong px-space-3 text-xs font-semibold text-accent-foreground"
              onClick={() => void host.history.clear()}
            >
              Clear history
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
    return <Empty icon={glyph.search} heading="No matches" description="Try other words." />;
  return (
    <Empty
      icon={glyph.history}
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
