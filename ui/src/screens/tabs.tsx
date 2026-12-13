import {
  isSameSurface,
  shownSurface,
  surfaceKey,
  surfaceTabs,
  type SearchTab,
  type Surface,
} from "@basalt/sdk";
import { memo, useLayoutEffect, useRef } from "react";
import { useHost, useRouteValue } from "@/host/context";
import { classes } from "@/styles/classes";

export const searchTabTitles: Readonly<Record<SearchTab, string>> = {
  top: "Top",
  latest: "Latest",
  people: "People",
  media: "Media",
};

const titles: Readonly<Record<string, string>> = {
  forYou: "For you",
  following: "Following",
  posts: "Posts",
  replies: "Replies",
  all: "All",
  mentions: "Mentions",
  ...searchTabTitles,
};

let focusAfterSwitch: string | null = null;

function tabOf(surface: Surface): string {
  return "tab" in surface ? surface.tab : surface.kind;
}

export function tabAfter(key: string, position: number, count: number): number | null {
  switch (key) {
    case "ArrowRight":
      return (position + 1) % count;
    case "ArrowLeft":
      return (position - 1 + count) % count;
    case "Home":
      return 0;
    case "End":
      return count - 1;
    default:
      return null;
  }
}

export const SurfaceTabs = memo(function SurfaceTabs({
  surface,
  label,
}: {
  surface: Surface;
  label: string;
}) {
  const host = useHost();
  const tabs = surfaceTabs(surface);
  const position = Math.max(
    0,
    tabs.findIndex((tab) => tabOf(tab) === tabOf(surface)),
  );
  const group = surfaceKey(tabs[0] ?? surface);
  const isShown = useRouteValue((route) => isSameSurface(shownSurface(route), surface));
  const list = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (!isShown) return;
    if (focusAfterSwitch !== group) return;
    focusAfterSwitch = null;
    list.current
      ?.querySelector<HTMLElement>('[aria-selected="true"]')
      ?.focus({ preventScroll: true });
  }, [group, isShown]);
  return (
    <div
      ref={list}
      role="tablist"
      aria-label={label}
      className="flex min-w-0 shrink items-center gap-badge-gap rounded-pill bg-background p-pill-inset shadow-ring"
    >
      {tabs.map((tab, index) => {
        const isSelected = index === position;
        return (
          <button
            key={surfaceKey(tab)}
            type="button"
            role="tab"
            aria-selected={isSelected}
            tabIndex={isSelected ? 0 : -1}
            className={classes(
              "pressable h-tab min-w-0 cursor-pointer truncate rounded-pill px-tab-inset text-sm whitespace-nowrap",
              isSelected
                ? "bg-surface font-semibold text-foreground shadow-ring-outer"
                : "font-medium text-secondary hover:text-foreground",
            )}
            onClick={() => host.navigation.select(tab)}
            onKeyDown={(event) => {
              const target = tabAfter(event.key, position, tabs.length);
              const chosen = target === null ? undefined : tabs[target];
              if (!chosen) return;
              event.preventDefault();
              if (target === position) return;
              focusAfterSwitch = group;
              host.navigation.select(chosen);
            }}
          >
            {titles[tabOf(tab)]}
          </button>
        );
      })}
    </div>
  );
});
