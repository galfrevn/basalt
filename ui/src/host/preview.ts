import { isSameSurface, surfaceKey, type Feed, type Session, type Snapshot } from "@basalt/sdk";
import { previewExport } from "../preview/export";
import {
  sampleArrivals,
  sampleEntries,
  sampleHeader,
  sampleMoreReplies,
  sampleNextMentions,
  sampleNextNotifications,
  sampleNextPage,
  sampleSnapshot,
} from "../preview/snapshot";
import type { Transport } from "./transport";

const arrival = 400;
const refresh = 20_000;

function wait(duration: number): Promise<void> {
  return new Promise<void>((resolve) => setTimeout(resolve, duration));
}

export function createPreview(session: Session = "signedIn"): Transport {
  let current = { ...sampleSnapshot(), session };
  const feeds = new Map<string, Feed>([[surfaceKey(current.surface), current.feed]]);
  const pages = new Map<string, number>();
  const listeners = new Set<(snapshot: Snapshot) => void>();
  let sequence = 0;
  const update = (next: Snapshot) => {
    current = next;
    feeds.set(surfaceKey(current.surface), current.feed);
    listeners.forEach((listener) => listener(current));
  };
  if (typeof window !== "undefined") {
    window.setInterval(() => {
      if (current.surface.kind !== "home" || current.feed.status !== "ready") return;
      sequence += 1;
      update({
        ...current,
        feed: {
          ...current.feed,
          entries: [...sampleArrivals(sequence), ...current.feed.entries],
        },
      });
    }, refresh);
  }
  const settle = (surface: Snapshot["surface"], feed: Feed) => {
    feeds.set(surfaceKey(surface), feed);
    if (isSameSurface(current.surface, surface)) update({ ...current, feed });
  };
  return {
    snapshot: async () => current,
    listen: async (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    signIn: async () => update({ ...current, session: "signingIn" }),
    cancelSignIn: async () => update({ ...current, session: "signedOut" }),
    open: async (surface) => {
      if (!isSameSurface(current.surface, surface) && current.feed.status === "loadingMore") {
        feeds.set(surfaceKey(current.surface), { ...current.feed, status: "ready" });
      }
      const cached = feeds.get(surfaceKey(surface));
      update({
        ...current,
        surface,
        header: sampleHeader(surface),
        feed: cached ?? { status: "loading", entries: [], filtered: [] },
      });
      if (cached) return;
      await wait(arrival);
      const filtered = sampleSnapshot().feed.filtered;
      settle(surface, { status: "ready", entries: sampleEntries(surface), filtered });
    },
    loadMore: async () => {
      if (current.feed.status !== "ready") return;
      const surface = current.surface;
      const feed = current.feed;
      const key = surfaceKey(surface);
      const request = (pages.get(key) ?? 0) + 1;
      pages.set(key, request);
      update({ ...current, feed: { ...current.feed, status: "loadingMore" } });
      await wait(600);
      if (pages.get(key) !== request) return;
      const more =
        surface.kind === "lists"
          ? []
          : surface.kind === "post"
            ? sampleMoreReplies(request)
            : surface.kind === "notifications"
              ? surface.tab === "mentions"
                ? sampleNextMentions(request)
                : sampleNextNotifications(request)
              : sampleNextPage(surface, request);
      settle(surface, { ...feed, status: "ready", entries: [...feed.entries, ...more] });
    },
    browse: async (post) => {
      const entry = current.feed.entries.find(
        (item) => item.kind === "post" && item.post.identifier === post,
      );
      if (entry?.kind === "post" && typeof window !== "undefined")
        window.open(entry.post.permalink, "_blank", "noopener,noreferrer");
    },
    export: async (identifiers, format) => {
      const available = [...feeds.values()].flatMap((feed) =>
        feed.entries.flatMap((entry) =>
          entry.kind === "post"
            ? [entry.post, ...(entry.post.quote ? [entry.post.quote] : [])]
            : [],
        ),
      );
      const posts = identifiers.map((identifier) => {
        const post = available.find((candidate) => candidate.identifier === identifier);
        if (!post) throw new Error("the post is no longer in a feed");
        return post;
      });
      return previewExport(posts, format);
    },
    openLink: async (address) => {
      window.open(address, "_blank", "noopener,noreferrer");
    },
    setTheme: async (theme) =>
      update({ ...current, preferences: { ...current.preferences, theme } }),
    setLayout: async (layout) =>
      update({ ...current, preferences: { ...current.preferences, layout } }),
    setWords: async () => {},
  };
}
