import type { Layout, Snapshot, Surface } from "@basalt/sdk";

import type { Transport } from "./transport";

export const snapshot: Snapshot = {
  session: "signedIn",
  surface: { kind: "home", tab: "forYou" },
  header: null,
  viewer: null,
  preferences: {
    theme: "light",
    accent: "blue",
    font: "system",
    textSize: "medium",
    disabledPlugins: [],
    layout: {
      isSidebarCollapsed: false,
      width: "comfortable",
      density: "comfortable",
      isContextOpen: false,
    },
  },
  feed: {
    status: "ready",
    entries: ["first", "second"].map((identifier) => ({
      kind: "post",
      identifier,
      isPromoted: false,
      isPinned: false,
      repostedBy: null,
      line: null,
      post: {
        identifier,
        author: { identifier, name: "Reader", handle: "reader", avatar: null, isVerified: false },
        createdAt: "2026-01-01T00:00:00Z",
        text: [],
        media: [],
        counts: { replies: 0, reposts: 0, quotes: 0, likes: 0, bookmarks: 0, views: null },
        quote: null,
        permalink: "https://example.com",
      },
    })),
    filtered: [],
  },
  trends: [],
};

export interface TransportDouble extends Transport {
  readonly opened: Surface[];
  readonly words: Map<string, readonly string[]>;
  readonly layouts: Layout[];
  emit(next: Snapshot): void;
}

export function createTransport(): TransportDouble {
  const words = new Map<string, readonly string[]>();
  const layouts: Layout[] = [];
  const opened: Surface[] = [];
  const listeners = new Set<(next: Snapshot) => void>();
  return {
    words,
    layouts,
    opened,
    emit: (next) => listeners.forEach((listener) => listener(next)),
    snapshot: async () => snapshot,
    listen: async (listener) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    signIn: async () => {},
    cancelSignIn: async () => {},
    loadMore: async () => {},
    open: async (surface) => {
      opened.push(surface);
    },
    browse: async () => {},
    openLink: async () => {},
    setTheme: async () => {},
    setAccent: async () => {},
    setFont: async () => {},
    setTextSize: async () => {},
    setDisabledPlugins: async () => {},
    setLayout: async (layout) => {
      layouts.push(layout);
    },
    setWords: async (source, list) => {
      if (list.length === 0) words.delete(source);
      else words.set(source, list);
    },
  };
}
