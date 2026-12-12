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

const starting: Readonly<Record<Destination, Surface | null>> = {
  home: { kind: "home", tab: "forYou" },
  search: null,
  notifications: { kind: "notifications", tab: "all" },
  bookmarks: { kind: "bookmarks" },
  lists: { kind: "lists" },
  profile: null,
};

export function createNavigation(): Navigation {
  const remembered = new Map<Destination, Surface | null>();
  const route = createStore<Route>({ destination: "home", surface: starting.home, stack: [] });
  return {
    route,
    go(destination) {
      if (route.value.destination === destination && route.value.stack.length === 0) return;
      const surface = remembered.get(destination) ?? starting[destination];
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
