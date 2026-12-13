import type { Artboard } from "../artboard";
import { home } from "./home";

const entries = home.snapshot.feed.entries.map((entry) =>
  entry.kind === "post" && entry.post.identifier === "coldstart"
    ? { ...entry, post: { ...entry.post, counts: { ...entry.post.counts, likes: 2814 } } }
    : entry,
);

const disabledPlugins = home.snapshot.preferences.disabledPlugins.filter(
  (plugin) => plugin !== "inspector",
);

export const inspector: Artboard = {
  ...home,
  overlay: { kind: "inspector" },
  snapshot: {
    ...home.snapshot,
    feed: { ...home.snapshot.feed, entries },
    preferences: { ...home.snapshot.preferences, disabledPlugins },
  },
};
