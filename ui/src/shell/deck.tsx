import { destinationOf, isSameSurface, surfaceKey, type Surface } from "@basalt/sdk";
import { memo, useEffect, useState } from "react";
import { Kbd } from "@/components/arc/kbd/kbd";
import { Tooltip } from "@/components/arc/tooltip/tooltip";
import { useHost, useSnapshotValue } from "@/host/context";
import { classes } from "@/styles/classes";
import { iconSize, stroke } from "@/styles/icons";
import { useRegionFocus } from "./regions";
import { SurfaceView } from "./screens";
import { ScreenTitle, TitleBarActive } from "./titlebar";
import { Icon } from "@/components/icon";
import { glyph } from "@/styles/glyphs";

const minute = 60;
const hour = 60 * minute;
const tick = 30_000;
const glyphs: Record<string, string> = {
  mod: "⌘",
  ctrl: "⌃",
  alt: "⌥",
  shift: "⇧",
};

function keyLabel(shortcut: string): string {
  return shortcut
    .split("+")
    .map((token) => glyphs[token] ?? token.toUpperCase())
    .join("");
}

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

type Loaded = "live" | number | null;

function useLoaded(surface: Surface): Loaded {
  return useSnapshotValue((snapshot) =>
    isSameSurface(snapshot.surface, surface)
      ? "live"
      : (snapshot.kept.find((kept) => isSameSurface(kept.surface, surface))?.updatedAt ?? null),
  );
}

function useLoadedName(surface: Surface): string | null {
  return useSnapshotValue((snapshot) =>
    isSameSurface(snapshot.surface, surface)
      ? (snapshot.header?.name ?? null)
      : (snapshot.kept.find((kept) => isSameSurface(kept.surface, surface))?.title ?? null),
  );
}

function Freshness({ state }: { state: Loaded }) {
  const now = useNow();
  if (state === "live")
    return (
      <span className="flex min-w-0 items-center gap-space-2 text-muted">
        <span className="size-column-dot shrink-0 rounded-pill bg-accent" aria-hidden="true" />
        <span className="truncate">Live</span>
      </span>
    );
  return (
    <span className="min-w-0 truncate text-muted">
      {state === null ? "Not loaded yet, focus to load" : freshness(state, now)}
    </span>
  );
}

function columnTitle(surface: Surface, name: string | null): string {
  switch (surface.kind) {
    case "home":
      return "Home";
    case "notifications":
      return "Notifications";
    case "search":
      return "Search";
    case "bookmarks":
      return "Bookmarks";
    case "lists":
      return "Lists";
    case "profile":
      return name ?? `@${surface.handle}`;
    case "history":
      return "History";
    case "list":
      return name ?? "List";
    case "post":
      return "Post";
  }
}

function columnSubtitle(surface: Surface): string {
  switch (surface.kind) {
    case "home":
      return surface.tab === "following" ? "Following" : "For you";
    case "notifications":
      return surface.tab === "mentions" ? "Mentions" : "All";
    case "search":
      return "Search";
    case "profile":
      return surface.tab === "media" ? "Media" : surface.tab === "replies" ? "Replies" : "Posts";
    case "list":
      return "List";
    default:
      return "";
  }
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
  const name = useLoadedName(column);
  const title = columnTitle(column, name);
  const subtitle = columnSubtitle(column);
  const loaded = useLoaded(surface);
  return (
    <section
      className="relative flex h-full min-w-deck-column flex-1 flex-col overflow-hidden rounded-panel bg-surface shadow-ring outline-none"
      aria-label={title}
      tabIndex={-1}
      data-region={position}
      onPointerDownCapture={() => {
        if (!isFocused) host.navigation.go(destinationOf(column), column);
      }}
      onFocusCapture={() => {
        if (!isFocused) host.navigation.go(destinationOf(column), column);
      }}
    >
      <header className="flex h-column-header shrink-0 items-center gap-space-2 border-b border-border-subtle px-space-3">
        <h2 className="m-0 min-w-0 truncate text-sm font-semibold text-foreground">{title}</h2>
        {subtitle && <span className="shrink-0 text-xs text-muted">{subtitle}</span>}
      </header>
      <div className="relative min-h-0 flex-1">
        {loaded !== null && (
          <SurfaceView surface={surface} destination={destinationOf(column)} depth={depth} />
        )}
      </div>
      <footer
        className={classes(
          "flex h-column-bar shrink-0 items-center gap-space-2 border-t border-border-subtle bg-surface pr-space-2 pl-cozy text-xs",
          isFocused && "shadow-column-focused",
        )}
      >
        {shortcut && <Kbd size="sm">{keyLabel(shortcut)}</Kbd>}
        <div className="flex min-w-0 flex-1" role="status">
          <Freshness state={loaded} />
        </div>
        {canRemoveHere && (
          <Tooltip content="Remove column" side="top">
            <button
              className="grid size-column-control shrink-0 cursor-pointer place-items-center rounded-item text-muted transition-colors ease-standard hover:bg-control-hover hover:text-foreground motion-reduce:transition-none"
              type="button"
              aria-label={`Remove column ${position + 1}`}
              onClick={() => void host.commands.run("column.remove")}
            >
              <Icon
                glyph={glyph.close}
                size={iconSize.tiny}
                strokeWidth={stroke.regular}
                aria-hidden="true"
              />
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
  const host = useHost();
  const regions = useRegionFocus(String(focused));
  const canAdd = host.commands.list().some((command) => command.identifier === "column.add");
  return (
    <>
      <ScreenTitle
        title="Columns"
        actions={
          canAdd && (
            <button
              className="pressable flex h-title-action shrink-0 cursor-pointer items-center rounded-control px-cozy text-xs font-medium text-foreground shadow-ring transition-colors ease-standard hover:bg-control-hover motion-reduce:transition-none"
              type="button"
              onClick={() => void host.commands.run("column.add")}
            >
              Add this screen as a column
            </button>
          )
        }
      />
      <div
        ref={regions}
        className="absolute inset-0 flex gap-inset-gap overflow-x-auto"
        role="group"
        aria-label="Columns"
      >
        {columns.map((column, position) => {
          const isFocused = position === focused;
          return (
            <TitleBarActive key={surfaceKey(column)} isActive={false}>
              <Column
                column={column}
                surface={isFocused ? shown : column}
                position={position}
                depth={isFocused ? depth : 0}
                isFocused={isFocused}
                canRemove={columns.length > 2}
              />
            </TitleBarActive>
          );
        })}
      </div>
    </>
  );
}
