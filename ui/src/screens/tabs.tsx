import { isSameSurface, shownSurface, surfaceKey, surfaceTabs, type Surface } from "@basalt/sdk";
import { memo, useLayoutEffect, useRef, type CSSProperties } from "react";
import { useHost, useRouteValue } from "@/host/context";

const titles: Readonly<Record<string, string>> = {
  forYou: "For you",
  following: "Following",
  posts: "Posts",
  replies: "Replies",
  media: "Media",
  top: "Top",
  latest: "Latest",
  people: "People",
  all: "All",
  mentions: "Mentions",
};

let lastShown: { group: string; position: number } | null = null;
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
    tabs.findIndex((tab) => isSameSurface(tab, surface)),
  );
  const group = surfaceKey(tabs[0] ?? surface);
  const isShown = useRouteValue((route) => isSameSurface(shownSurface(route), surface));
  const list = useRef<HTMLDivElement>(null);
  const indicator = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    if (!isShown) return;
    const previous = lastShown?.group === group ? lastShown.position : position;
    lastShown = { group, position };
    if (previous !== position && indicator.current) {
      indicator.current.style.setProperty("--tab-from", String(previous));
      for (const animation of indicator.current.getAnimations()) {
        animation.cancel();
        animation.play();
      }
    }
    if (focusAfterSwitch !== group) return;
    focusAfterSwitch = null;
    list.current
      ?.querySelector<HTMLElement>('[aria-selected="true"]')
      ?.focus({ preventScroll: true });
  }, [group, position, isShown]);
  return (
    <div
      ref={list}
      role="tablist"
      aria-label={label}
      className="relative flex h-tab max-w-reading"
      style={
        {
          "--tab-count": tabs.length,
          "--tab-position": position,
        } as CSSProperties
      }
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
            className="min-w-0 flex-1 cursor-pointer truncate px-space-2 text-base text-secondary hover:text-foreground aria-selected:font-medium aria-selected:text-foreground"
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
      <span ref={indicator} className="tab-indicator" aria-hidden="true" />
    </div>
  );
});
