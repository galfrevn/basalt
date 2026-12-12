import type { HomeTab, NotificationsTab, ProfileTab, SearchTab, Surface } from "./model";
import type { Route } from "./route";

const homeTabs: readonly HomeTab[] = ["forYou", "following"];
const profileTabs: readonly ProfileTab[] = ["posts", "replies", "media"];
const searchTabs: readonly SearchTab[] = ["top", "latest", "people", "media"];
const notificationsTabs: readonly NotificationsTab[] = ["all", "mentions"];

export function shownSurface(route: Route): Surface | null {
  return route.stack.at(-1) ?? route.surface;
}

export function surfaceKey(surface: Surface): string {
  return JSON.stringify(surface, Object.keys(surface).toSorted());
}

export function isSameSurface(first: Surface | null, second: Surface | null): boolean {
  if (first === null || second === null) return first === second;
  return surfaceKey(first) === surfaceKey(second);
}

export function surfaceTabs(surface: Surface): readonly Surface[] {
  switch (surface.kind) {
    case "home":
      return homeTabs.map((tab) => ({ kind: "home", tab }));
    case "profile":
      return profileTabs.map((tab) => ({ ...surface, tab }));
    case "search":
      return searchTabs.map((tab) => ({ ...surface, tab }));
    case "notifications":
      return notificationsTabs.map((tab) => ({ kind: "notifications", tab }));
    case "post":
    case "bookmarks":
    case "lists":
    case "list":
    case "history":
      return [];
  }
}
