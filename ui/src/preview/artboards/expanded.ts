import type { Artboard } from "../artboard";
import { home } from "./home";

export const expanded: Artboard = {
  ...home,
  snapshot: {
    ...home.snapshot,
    preferences: {
      ...home.snapshot.preferences,
      layout: { ...home.snapshot.preferences.layout, isSidebarCollapsed: false },
    },
  },
};
