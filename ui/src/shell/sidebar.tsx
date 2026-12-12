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
import { LayoutGroup } from "motion/react";
import { SlotText } from "@/components/arc/slot-text/slot-text";
import { Tooltip } from "@/components/arc/tooltip/tooltip";
import { useHost, useLayout, usePanel, useRoute, useSnapshotValue } from "@/host/context";
import { Hint, Row } from "./row";

const places: readonly { destination: Destination; title: string; icon: LucideIcon }[] = [
  { destination: "home", title: "Home", icon: House },
  { destination: "search", title: "Search", icon: Search },
  { destination: "notifications", title: "Notifications", icon: Bell },
  { destination: "bookmarks", title: "Bookmarks", icon: Bookmark },
  { destination: "lists", title: "Lists", icon: List },
  { destination: "profile", title: "Profile", icon: UserRound },
  { destination: "history", title: "History", icon: History },
];

function useShortcut(command: string): string | undefined {
  const host = useHost();
  return host.commands.list().find((listed) => listed.identifier === command)?.keys[0];
}

function filteredLabel(count: number): string {
  if (count === 0) return "Filtered, nothing hidden yet";
  return `Filtered, ${count} ${count === 1 ? "post" : "posts"} hidden`;
}

function Place({
  destination,
  title,
  icon,
  isCurrent,
}: {
  destination: Destination;
  title: string;
  icon: LucideIcon;
  isCurrent: boolean;
}) {
  const host = useHost();
  const shortcut = useShortcut(`go.${destination}`);
  return (
    <li>
      <Tooltip content={<Hint label={title} shortcut={shortcut} />} side="right">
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
  const shortcut = useShortcut("panel.settings");
  return (
    <Tooltip content={<Hint label="Settings" shortcut={shortcut} />} side="right">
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
  const shortcut = useShortcut("panel.filtered");
  return (
    <Tooltip content={<Hint label="Filtered posts" shortcut={shortcut} />} side="right">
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

function Collapse({ isCollapsed }: { isCollapsed: boolean }) {
  const host = useHost();
  const shortcut = useShortcut("layout.sidebar");
  const label = isCollapsed ? "Expand sidebar" : "Collapse sidebar";
  return (
    <Tooltip content={<Hint label={label} shortcut={shortcut} />} side="right">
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

export function Sidebar() {
  const { isSidebarCollapsed } = useLayout();
  const { destination } = useRoute();
  const isHistoryEnabled = useSnapshotValue(
    (snapshot) => !snapshot.preferences.disabledPlugins.includes("history"),
  );
  return (
    <aside
      className="group/sidebar flex h-full w-sidebar shrink-0 flex-col overflow-x-clip data-collapsed:w-rail"
      id="sidebar"
      aria-label="Sidebar"
      data-collapsed={isSidebarCollapsed || undefined}
    >
      <div className="h-titlebar shrink-0" data-tauri-drag-region />
      <LayoutGroup id="sidebar">
        <nav className="px-space-3" aria-label="Destinations">
          <ul className="flex flex-col gap-space-1">
            {places
              .filter((place) => place.destination !== "history" || isHistoryEnabled)
              .map((place) => (
                <Place
                  key={place.destination}
                  {...place}
                  isCurrent={destination === place.destination}
                />
              ))}
          </ul>
        </nav>
      </LayoutGroup>
      <div className="min-h-space-6 flex-1" data-tauri-drag-region />
      <div className="flex flex-col gap-space-1 px-space-3 pb-space-4">
        <FilteredRow />
        <SettingsRow />
        <Collapse isCollapsed={isSidebarCollapsed} />
      </div>
    </aside>
  );
}
