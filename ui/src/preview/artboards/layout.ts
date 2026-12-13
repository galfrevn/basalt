import type { Artboard } from "../artboard";
import { home } from "./home";

export const layout: Artboard = {
  ...home,
  overlay: { kind: "settings", section: "layout" },
  snapshot: {
    ...home.snapshot,
    preferences: {
      ...home.snapshot.preferences,
      layout: { ...home.snapshot.preferences.layout, width: "wide" },
    },
  },
};
