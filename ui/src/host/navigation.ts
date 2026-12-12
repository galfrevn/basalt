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
  go(destination: Destination): void;
  open(surface: Surface): void;
  select(surface: Surface): void;
  back(): void;
}

function starting(destination: Destination, viewer: string | null): Surface | null {
  switch (destination) {
    case "home":
      return { kind: "home", tab: "forYou" };
    case "search":
      return null;
    case "notifications":
      return { kind: "notifications", tab: "all" };
    case "bookmarks":
      return { kind: "bookmarks" };
    case "lists":
      return { kind: "lists" };
    case "profile":
      return viewer === null ? null : { kind: "profile", handle: viewer, tab: "posts" };
  }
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
    go(destination) {
      if (route.value.destination === destination && route.value.stack.length === 0) return;
      const surface = remembered.get(destination) ?? starting(destination, viewer());
      route.set({ destination, surface, stack: [] });
    },
    open(surface) {
      if (isSameSurface(shownSurface(route.value), surface)) return;
      route.set({ ...route.value, stack: [...route.value.stack, surface] });
    },
    select(surface) {
      const { destination, stack } = route.value;
      if (isSameSurface(shownSurface(route.value), surface)) return;
      if (stack.length > 0) {
        route.set({ ...route.value, stack: [...stack.slice(0, -1), surface] });
        return;
      }
      remembered.set(destination, surface);
      route.set({ ...route.value, surface });
    },
    back() {
      if (route.value.stack.length === 0) return;
      route.set({ ...route.value, stack: route.value.stack.slice(0, -1) });
    },
  };
}
