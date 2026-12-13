import type { Trend } from "@basalt/sdk";

import type { Artboard } from "../artboard";
import { baitEntries, snapshot } from "./base";

const now = "2026-12-12T18:30:00Z";
const nowMilliseconds = Date.parse(now);

const rows: readonly [string | null, string, string | null][] = [
  ["Technology · Trending", "Local-first", "18.2K posts"],
  ["Trending", "Northern lights", "94K posts"],
  ["Design · Trending", "Variable fonts", "6,104 posts"],
  ["Science · Trending", "Perseverance", "41K posts"],
  ["Trending", "Cold start", "2,880 posts"],
  ["Sports · Trending", "Final round", "120K posts"],
  ["Music · Trending", "Vinyl Friday", "12.6K posts"],
];

const trends: readonly Trend[] = rows.map(([context, name, postCount]) => ({
  name,
  context,
  postCount,
  query: name,
}));

export const search: Artboard = {
  now,
  destination: "search",
  surface: null,
  snapshot: {
    ...snapshot,
    surface: { kind: "search", query: "", tab: "top" },
    feed: { status: "ready", entries: [], filtered: baitEntries() },
    trends: [...trends],
    trendsUpdatedAt: nowMilliseconds - 20000,
    unreadNotifications: 3,
  },
};
