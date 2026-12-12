import type { Action, Layout, Snapshot, Surface } from "@basalt/sdk";

import type { Transport } from "./transport";

export const snapshot: Snapshot = {
  session: "signedIn",
  surface: { kind: "home", tab: "forYou" },
  header: null,
  viewer: null,
  restorePosition: null,
  leftOff: null,
  thread: null,
  preferences: {
    theme: "light",
    accent: "blue",
    font: "system",
    textSize: "medium",
    disabledPlugins: [],
    hiddenPosts: [],
    mutedHandles: [],
    forYouReading: { positions: [], seen: null },
    followingReading: { positions: [], seen: null },
    layout: {
      isSidebarCollapsed: false,
      width: "comfortable",
      density: "comfortable",
      isContextOpen: false,
      isFocusMode: false,
      isReadingPositionRemembered: true,
      arrangement: "single",
      columns: [
        { kind: "home", tab: "forYou" },
        { kind: "notifications", tab: "all" },
      ],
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
        isLiked: false,
        isReposted: false,
        isBookmarked: false,
      },
    })),
    filtered: [],
  },
  trends: [],
  pending: [],
  notice: null,
  kept: [],
};

export interface TransportDouble extends Transport {
  readonly opened: Surface[];
  readonly kept: (readonly Surface[])[];
  readonly words: Map<string, readonly string[]>;
  readonly layouts: Layout[];
  readonly acted: Action[];
  readonly hidden: [string, boolean][];
  readonly muted: [string, boolean][];
  emit(next: Snapshot): void;
}

export function createTransport(): TransportDouble {
  const words = new Map<string, readonly string[]>();
  const layouts: Layout[] = [];
  const opened: Surface[] = [];
  const kept: (readonly Surface[])[] = [];
  const acted: Action[] = [];
  const hidden: [string, boolean][] = [];
  const muted: [string, boolean][] = [];
  const listeners = new Set<(next: Snapshot) => void>();
  return {
    words,
    layouts,
    opened,
    kept,
    acted,
    hidden,
    muted,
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
    keep: async (surfaces) => {
      kept.push(surfaces);
    },
    act: async (action) => {
      acted.push(action);
    },
    browse: async () => {},
    export: async () => "",
    exportThread: async () => "",
    openLink: async () => {},
    setTheme: async () => {},
    setAccent: async () => {},
    setFont: async () => {},
    setTextSize: async () => {},
    setDisabledPlugins: async () => {},
    bridgeStatus: async () => null,
    setBridgeEnabled: async () => {},
    regenerateBridgeToken: async () => {},
    setLayout: async (layout) => {
      layouts.push(layout);
    },
    rememberPosition: async () => {},
    acknowledgeRestore: async () => {},
    setWords: async (source, list) => {
      if (list.length === 0) words.delete(source);
      else words.set(source, list);
    },
    setHidden: async (post, isHidden) => {
      hidden.push([post, isHidden]);
    },
    setMuted: async (handle, isMuted) => {
      muted.push([handle, isMuted]);
    },
  };
}
