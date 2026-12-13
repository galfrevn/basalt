import type { Artboard } from "../artboard";
import { baitEntries, snapshot } from "./base";

export const sidebarPiece: Artboard = {
  now: "2026-12-12T18:30:00Z",
  destination: "home",
  piece: { kind: "sidebar" },
  snapshot: {
    ...snapshot,
    feed: { status: "ready", entries: [], filtered: baitEntries() },
    unreadNotifications: 3,
  },
};
