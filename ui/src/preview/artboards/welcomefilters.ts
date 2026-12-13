import type { Artboard } from "../artboard";
import { snapshot } from "./base";

export const welcomefilters: Artboard = {
  now: "2026-12-12T18:30:00Z",
  destination: "home",
  welcomeStep: 1,
  filterPreview: {
    examined: 200,
    total: 67,
    counts: [
      { rule: "ads", count: 41 },
      { rule: "bait", count: 17 },
      { rule: "words", count: 9 },
    ],
  },
  snapshot: {
    ...snapshot,
    preferences: {
      ...snapshot.preferences,
      isOnboarded: false,
      filters: {
        enabled: ["ads", "bait", "words"],
        words: ["crypto", "giveaway", "thread 🧵", "airdrop"],
        isShownInline: false,
      },
    },
  },
};
