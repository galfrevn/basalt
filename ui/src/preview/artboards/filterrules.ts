import type { Artboard } from "../artboard";
import { home } from "./home";

const words = ["crypto", "giveaway", "thread 🧵", "airdrop", "ratio", "link in bio"];

export const filterrules: Artboard = {
  ...home,
  overlay: { kind: "panel", panel: "settings", section: "filters" },
  snapshot: {
    ...home.snapshot,
    preferences: {
      ...home.snapshot.preferences,
      filters: { enabled: ["ads", "bait", "words"], words, isShownInline: false },
      muted: [
        { handle: "growthhacks", mutedAt: "2026-12-09T18:30:00Z" },
        { handle: "dailyalpha", mutedAt: "2026-12-04T18:30:00Z" },
      ],
    },
    filteredThisWeek: {
      total: 546,
      counts: [
        { rule: "ads", count: 412 },
        { rule: "bait", count: 96 },
        { rule: "words", count: 38 },
      ],
    },
  },
};
