import type {
  Feed,
  HomeTab,
  NotificationsTab,
  ProfileTab,
  SearchTab,
  Snapshot,
  Surface,
} from "./model";
import type { Destination, Route } from "./route";

const homeTabs: readonly HomeTab[] = ["forYou", "following"];
const profileTabs: readonly ProfileTab[] = ["posts", "replies", "media"];
const searchTabs: readonly SearchTab[] = ["top", "latest", "people", "media"];
const notificationsTabs: readonly NotificationsTab[] = ["all", "mentions"];

export function shownSurface(route: Route): Surface | null {
  return route.stack.at(-1) ?? route.surface;
}

function keysOf(value: object): string[] {
  return Object.entries(value).flatMap(([key, nested]) =>
    nested !== null && typeof nested === "object" ? [key, ...keysOf(nested)] : [key],
  );
}

export function surfaceKey(surface: Surface): string {
  return JSON.stringify(surface, keysOf(surface).toSorted());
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
      return notificationsTabs.map((tab) => ({
        kind: "notifications",
        tab,
        mentions: { kind: "everyone" },
      }));
    case "post":
    case "bookmarks":
    case "lists":
    case "list":
    case "history":
      return [];
  }
}

export function isBrowsable(surface: Surface | null): surface is Surface {
  return (
    surface !== null &&
    surface.kind !== "post" &&
    surface.kind !== "lists" &&
    surface.kind !== "history"
  );
}

export function destinationOf(surface: Surface): Destination {
  switch (surface.kind) {
    case "home":
    case "post":
      return "home";
    case "list":
    case "lists":
      return "lists";
    case "profile":
    case "search":
    case "notifications":
    case "bookmarks":
    case "history":
      return surface.kind;
  }
}

export function feedOf(snapshot: Snapshot, surface: Surface | null): Feed | null {
  if (surface === null) return null;
  if (isSameSurface(snapshot.surface, surface)) return snapshot.feed;
  return snapshot.kept.find((kept) => isSameSurface(kept.surface, surface))?.feed ?? null;
}
