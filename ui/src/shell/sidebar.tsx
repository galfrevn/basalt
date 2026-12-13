import type { Destination } from "@basalt/sdk";
import {
  Bell,
  Bookmark,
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

function unreadLabel(count: number): string {
  if (count === 0) return "Notifications";
  return `Notifications, ${count} unread`;
}

function Unread({ count }: { count: number }) {
  if (count === 0) return null;
  return (
    <>
      <span
        className="grid h-badge min-w-badge place-items-center rounded-pill bg-accent px-space-1 text-xs font-bold text-accent-foreground tabular-nums transition-opacity duration-standard ease-standard group-data-collapsed/sidebar:opacity-0 motion-reduce:transition-none"
        aria-hidden="true"
      >
        {count}
      </span>
      <span
        className="absolute top-space-1 right-space-2 size-space-2 rounded-pill bg-accent opacity-0 ring-2 ring-background transition-opacity duration-standard ease-standard group-data-collapsed/sidebar:opacity-100 motion-reduce:transition-none"
        aria-hidden="true"
      />
    </>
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
  const unread = useSnapshotValue((snapshot) =>
    destination === "notifications" ? snapshot.unreadNotifications : 0,
  );
  return (
    <li>
      <Tooltip content={title} side="right">
        <Row
          icon={icon}
          label={title}
          isCurrent={isCurrent}
          aria-current={isCurrent ? "page" : undefined}
          aria-label={destination === "notifications" ? unreadLabel(unread) : undefined}
          onClick={() => host.navigation.go(destination)}
          accessory={<Unread count={unread} />}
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
                className="relative inline-flex! shrink-0 items-center text-sm text-secondary tabular-nums transition-opacity duration-standard ease-standard group-data-collapsed/sidebar:opacity-0 motion-reduce:transition-none"
                value={count}
                announce={false}
              />
              <span
                className="absolute top-space-1 right-space-1 grid h-space-4 min-w-space-4 place-items-center rounded-pill bg-accent px-space-1 text-2xs font-bold text-accent-foreground tabular-nums opacity-0 transition-opacity duration-standard ease-standard group-data-collapsed/sidebar:opacity-100 motion-reduce:transition-none"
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
        label="Collapse"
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
      className="flex h-full w-sidebar shrink-0 flex-col overflow-x-clip bg-background group-data-collapsed/sidebar:w-rail"
      id="sidebar"
      aria-label="Sidebar"
    >
      <div className="h-titlebar shrink-0" />
      <nav className="px-space-2" aria-label="Destinations">
        <ul className="flex flex-col gap-space-1">
          {places
            .filter((place) => place.destination !== "history" || isHistoryEnabled)
            .map((place) => (
              <Place key={place.destination} {...place} />
            ))}
        </ul>
      </nav>
      <div className="min-h-space-6 flex-1" data-tauri-drag-region />
      <div className="flex flex-col gap-space-1 px-space-2 pb-space-4">
        <FilteredRow />
        <SettingsRow />
        <Collapse />
      </div>
    </aside>
  );
});
