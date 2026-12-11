import type { Destination, Route, View } from "@basalt/sdk";

import { createStore, type Store } from "./store";

export interface Navigation {
  readonly route: Store<Route>;
  go(destination: Destination): void;
  open(view: View): void;
  back(): void;
}

export function createNavigation(): Navigation {
  const route = createStore<Route>({ destination: "home", stack: [] });
  return {
    route,
    go(destination) {
      if (route.value.destination === destination && route.value.stack.length === 0) return;
      route.set({ destination, stack: [] });
    },
    open(view) {
      route.set({ ...route.value, stack: [...route.value.stack, view] });
    },
    back() {
      if (route.value.stack.length === 0) return;
      route.set({ ...route.value, stack: route.value.stack.slice(0, -1) });
    },
  };
}
