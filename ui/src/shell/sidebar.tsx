import type { Destination } from "@basalt/sdk";
import {
  Bell,
  Bookmark,
  Command,
  History,
  House,
  List,
  ListFilter,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings2,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import { memo } from "react";
import { SlotText } from "@/components/arc/slot-text/slot-text";
import { Tooltip } from "@/components/arc/tooltip/tooltip";
import { useHost, useLayoutValue, usePanel, useRouteValue, useSnapshotValue } from "@/host/context";
import { iconSize, stroke } from "@/styles/icons";
import { Account } from "./account";
import { Row } from "./row";

const places: readonly { destination: Destination; title: string; icon: LucideIcon }[] = [
  { destination: "home", title: "Home", icon: House },
  { destination: "search", title: "Search", icon: Search },
  { destination: "notifications", title: "Notifications", icon: Bell },
  { destination: "bookmarks", title: "Bookmarks", icon: Bookmark },
  { destination: "lists", title: "Lists", icon: List },
  { destination: "profile", title: "Profile", icon: UserRound },
  { destination: "history", title: "History", icon: History },
];

function filteredLabel(count: number): string {
  if (count === 0) return "Filtered, nothing hidden yet";
  return `Filtered, ${count} ${count === 1 ? "post" : "posts"} hidden`;
}

function Palette() {
  const host = useHost();
  return (
    <Tooltip content="Go to or run a command" side="right">
      <button
        className="pressable flex h-rail-item shrink-0 cursor-pointer items-center gap-space-2 rounded-control bg-row-hover pr-snug pl-cozy text-sm text-secondary shadow-ring transition-colors ease-standard hover:text-foreground group-data-collapsed/sidebar:w-rail-item group-data-collapsed/sidebar:justify-center group-data-collapsed/sidebar:bg-transparent group-data-collapsed/sidebar:px-0 motion-reduce:transition-none"
        type="button"
        aria-label="Go to or run a command"
        onClick={() => host.palette.toggle()}
      >
        <Command
          className="shrink-0"
          size={iconSize.small}
          strokeWidth={stroke.regular}
          aria-hidden="true"
        />
        <span className="flex-1 text-left group-data-collapsed/sidebar:hidden">Go to or run…</span>
        <kbd className="flex h-hint items-center rounded-media-badge px-space-1 font-mono text-key text-muted shadow-ring group-data-collapsed/sidebar:hidden">
          ⌘K
        </kbd>
      </button>
    </Tooltip>
  );
}

function Place({
  destination,
  title,
  icon,
}: {
  destination: Destination;
  title: string;
  icon: LucideIcon;
}) {
  const host = useHost();
  const isCurrent = useRouteValue((route) => route.destination === destination);
  return (
    <li>
      <Tooltip content={title} side="right">
        <Row
          icon={icon}
          label={title}
          isCurrent={isCurrent}
          aria-current={isCurrent ? "page" : undefined}
          onClick={() => host.navigation.go(destination)}
        />
      </Tooltip>
    </li>
  );
}

function SettingsRow() {
  const host = useHost();
  const isOpen = usePanel() === "settings";
  return (
    <Tooltip content="Settings" side="right">
      <Row
        icon={Settings2}
        label="Settings"
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        onClick={() => host.panels.toggle("settings")}
      />
    </Tooltip>
  );
}

function FilteredRow() {
  const host = useHost();
  const count = useSnapshotValue((snapshot) => snapshot.feed.filtered.length);
  const isOpen = usePanel() === "filtered";
  return (
    <Tooltip content="Filtered posts" side="right">
      <Row
        icon={ListFilter}
        label="Filtered"
        aria-label={filteredLabel(count)}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        onClick={() => host.panels.toggle("filtered")}
        accessory={
          count > 0 && (
            <>
              <SlotText
                className="inline-flex! shrink-0 items-center text-xs text-muted tabular-nums group-data-collapsed/sidebar:hidden!"
                value={count}
                announce={false}
              />
              <span
                className="absolute top-space-1 right-space-1 hidden h-count min-w-count place-items-center rounded-pill bg-border px-space-1 text-2xs font-bold text-foreground tabular-nums group-data-collapsed/sidebar:grid"
                aria-hidden="true"
              >
                {count}
              </span>
            </>
          )
        }
      />
    </Tooltip>
  );
}

function Collapse() {
  const host = useHost();
  const isCollapsed = useLayoutValue((layout) => layout.isSidebarCollapsed);
  const label = isCollapsed ? "Expand sidebar" : "Collapse sidebar";
  return (
    <Tooltip content={label} side="right">
      <Row
        icon={isCollapsed ? PanelLeftOpen : PanelLeftClose}
        label={label}
        aria-label={label}
        aria-expanded={!isCollapsed}
        aria-controls="sidebar"
        onClick={() => void host.layout.update({ isSidebarCollapsed: !isCollapsed })}
      />
    </Tooltip>
  );
}

export const Sidebar = memo(function Sidebar() {
  const isHistoryEnabled = useSnapshotValue(
    (snapshot) => !snapshot.preferences.disabledPlugins.includes("history"),
  );
  return (
    <aside
      className="flex h-full w-sidebar shrink-0 flex-col items-stretch overflow-x-clip bg-background px-space-2 pt-space-1 pb-space-2 group-data-collapsed/sidebar:w-rail group-data-collapsed/sidebar:items-center"
      id="sidebar"
      aria-label="Sidebar"
    >
      <Palette />
      <nav className="mt-cozy" aria-label="Destinations">
        <ul className="flex flex-col gap-space-1">
          {places
            .filter((place) => place.destination !== "history" || isHistoryEnabled)
            .map((place) => (
              <Place key={place.destination} {...place} />
            ))}
        </ul>
      </nav>
      <div className="min-h-space-4 flex-1" data-tauri-drag-region />
      <div className="flex flex-col gap-space-1">
        <FilteredRow />
        <SettingsRow />
        <Collapse />
      </div>
      <Account />
    </aside>
  );
});
