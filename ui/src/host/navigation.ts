import {
  isSameSurface,
  shownSurface,
  type Destination,
  type Route,
  type Surface,
} from "@basalt/sdk";

import { createStore, type Store } from "./store";

export interface Navigation {
  readonly route: Store<Route>;
  go(destination: Destination, surface?: Surface): void;
  open(surface: Surface): void;
  select(surface: Surface): void;
  back(): void;
  viewerArrived(): void;
}

function starting(destination: Destination, viewer: string | null): Surface | null {
  switch (destination) {
    case "home":
      return { kind: "home", tab: "forYou" };
    case "search":
    case "digest":
      return null;
    case "notifications":
      return { kind: "notifications", tab: "all", mentions: { kind: "everyone" } };
    case "bookmarks":
      return { kind: "bookmarks" };
    case "lists":
      return { kind: "lists" };
    case "history":
      return { kind: "history" };
    case "profile":
      return viewer === null
        ? null
        : { kind: "profile", handle: viewer.toLowerCase(), tab: "posts" };
  }
}

function withoutMentionsFilter(surface: Surface): Surface {
  return surface.kind === "notifications" && surface.mentions.kind !== "everyone"
    ? { ...surface, mentions: { kind: "everyone" } }
    : surface;
}

export function createNavigation(viewer: () => string | null = () => null): Navigation {
  const remembered = new Map<Destination, Surface | null>();
  const route = createStore<Route>({
    destination: "home",
    surface: starting("home", viewer()),
    stack: [],
  });
  return {
    route,
    go(destination, selected) {
      let surface = selected ?? remembered.get(destination) ?? starting(destination, viewer());
      if (selected) remembered.set(destination, withoutMentionsFilter(selected));
      if (destination === "profile" && !selected) {
        const own = starting(destination, viewer());
        surface =
          own?.kind === "profile" &&
          surface?.kind === "profile" &&
          surface.handle.toLowerCase() === own.handle
            ? { ...own, tab: surface.tab }
            : own;
      }
      if (
        route.value.destination === destination &&
        route.value.stack.length === 0 &&
        isSameSurface(route.value.surface, surface)
      )
        return;
      route.set({ destination, surface, stack: [] });
    },
    open(surface) {
      if (surface.kind === "profile")
        surface = { ...surface, handle: surface.handle.toLowerCase() };
      if (isSameSurface(shownSurface(route.value), surface)) return;
      route.set({ ...route.value, stack: [...route.value.stack, surface] });
    },
    select(surface) {
      if (surface.kind === "profile")
        surface = { ...surface, handle: surface.handle.toLowerCase() };
      const { destination, stack } = route.value;
      if (isSameSurface(shownSurface(route.value), surface)) return;
      if (stack.length > 0) {
        route.set({ ...route.value, stack: [...stack.slice(0, -1), surface] });
        return;
      }
      remembered.set(destination, withoutMentionsFilter(surface));
      route.set({ ...route.value, surface });
    },
    back() {
      if (route.value.stack.length === 0) return;
      route.set({ ...route.value, stack: route.value.stack.slice(0, -1) });
    },
    viewerArrived() {
      if (route.value.destination !== "profile" || route.value.surface !== null) return;
      const surface = starting("profile", viewer());
      if (surface !== null) route.set({ ...route.value, surface });
    },
  };
}
