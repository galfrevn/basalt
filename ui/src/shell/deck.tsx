import { destinationOf, isSameSurface, surfaceKey, type Surface } from "@basalt/sdk";
import { X } from "lucide-react";
import { memo, useEffect, useState } from "react";
import { Kbd } from "@/components/arc/kbd/kbd";
import { Tooltip } from "@/components/arc/tooltip/tooltip";
import { useHost, useSnapshotValue } from "@/host/context";
import { classes } from "@/styles/classes";
import { iconSize, stroke } from "@/styles/icons";
import { useRegionFocus } from "./regions";
import { SurfaceView } from "./screens";
import { TitleBarActive } from "./titlebar";

const minute = 60;
const hour = 60 * minute;
const tick = 30_000;

function freshness(updatedAt: number, now: number): string {
  const seconds = Math.max(0, Math.floor(now / 1000) - updatedAt);
  if (seconds < minute) return "Updated just now";
  if (seconds < hour) return `Updated ${Math.floor(seconds / minute)}m ago`;
  return `Updated ${Math.floor(seconds / hour)}h ago`;
}

function useNow(): number {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), tick);
    return () => clearInterval(timer);
  }, []);
  return now;
}

function Freshness({ surface }: { surface: Surface }) {
  const now = useNow();
  const state = useSnapshotValue((snapshot) =>
    isSameSurface(snapshot.surface, surface)
      ? "live"
      : (snapshot.kept.find((kept) => isSameSurface(kept.surface, surface))?.updatedAt ?? null),
  );
  if (state === "live")
    return (
      <span className="flex min-w-0 items-center gap-space-2 text-foreground">
        <span className="size-column-dot shrink-0 rounded-pill bg-accent" aria-hidden="true" />
        <span className="truncate">Live</span>
      </span>
    );
  return (
    <span className="min-w-0 truncate">
      {state === null ? "Not loaded yet, focus to load" : freshness(state, now)}
    </span>
  );
}

const Column = memo(function Column({
  column,
  surface,
  position,
  depth,
  isFocused,
  canRemove,
}: {
  column: Surface;
  surface: Surface;
  position: number;
  depth: number;
  isFocused: boolean;
  canRemove: boolean;
}) {
  const host = useHost();
  const shortcut = host.commands
    .list()
    .find((command) => command.identifier === `column.${position + 1}`)?.keys[0];
  const canRemoveHere =
    canRemove && host.commands.list().some((command) => command.identifier === "column.remove");
  return (
    <section
      className="relative flex h-full min-w-deck-column flex-1 flex-col border-r border-border outline-none last:border-r-0"
      aria-label={`Column ${position + 1}`}
      tabIndex={-1}
      data-region={position}
      onPointerDownCapture={() => {
        if (!isFocused) host.navigation.go(destinationOf(column), column);
      }}
      onFocusCapture={() => {
        if (!isFocused) host.navigation.go(destinationOf(column), column);
      }}
    >
      <div className="relative min-h-0 flex-1">
        <TitleBarActive isActive={isFocused}>
          <SurfaceView surface={surface} destination={destinationOf(column)} depth={depth} />
        </TitleBarActive>
      </div>
      <footer
        className={classes(
          "flex h-column-bar shrink-0 items-center gap-space-2 border-t border-border bg-background px-space-3 text-xs text-secondary",
          isFocused && "shadow-column-focused",
        )}
      >
        {shortcut && <Kbd keys={shortcut} size="sm" />}
        <div className="flex min-w-0 flex-1" role="status">
          <Freshness surface={surface} />
        </div>
        {canRemoveHere && (
          <Tooltip content="Remove column" side="top">
            <button
              className="grid size-column-control shrink-0 cursor-pointer place-items-center rounded-pill text-secondary transition-colors ease-standard hover:bg-control-hover hover:text-foreground motion-reduce:transition-none"
              type="button"
              aria-label={`Remove column ${position + 1}`}
              onClick={() => void host.commands.run("column.remove")}
            >
              <X size={iconSize.small} strokeWidth={stroke.regular} aria-hidden="true" />
            </button>
          </Tooltip>
        )}
      </footer>
    </section>
  );
});

export function Deck({
  columns,
  focused,
  shown,
  depth,
}: {
  columns: readonly Surface[];
  focused: number;
  shown: Surface;
  depth: number;
}) {
  const regions = useRegionFocus(String(focused));
  return (
    <div
      ref={regions}
      className="absolute inset-0 flex overflow-x-auto"
      role="group"
      aria-label="Columns"
    >
      {columns.map((column, position) => {
        const isFocused = position === focused;
        return (
          <Column
            key={surfaceKey(column)}
            column={column}
            surface={isFocused ? shown : column}
            position={position}
            depth={isFocused ? depth : 0}
            isFocused={isFocused}
            canRemove={columns.length > 2}
          />
        );
      })}
    </div>
  );
}
