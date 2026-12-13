import type {
  Author,
  Counts,
  Filtered,
  Fragment,
  Post,
  PostEntry,
  Preferences,
  Snapshot,
} from "@basalt/sdk";

const viewer = "iriscalder";

export function author(
  identifier: string,
  name: string,
  handle: string,
  isVerified = false,
): Author {
  return { identifier, name, handle, avatar: null, isVerified };
}

export function words(value: string): Fragment {
  return { kind: "text", text: value };
}

export function address(label: string, target: string): Fragment {
  return { kind: "link", label, target };
}

export function tally(
  replies: number,
  reposts: number,
  likes: number,
  views: number | null,
): Counts {
  return { replies, reposts, quotes: 0, likes, bookmarks: 0, views };
}

export function post(
  identifier: string,
  writer: Author,
  createdAt: string,
  text: readonly Fragment[],
  counts: Counts,
): Post {
  return {
    identifier,
    author: writer,
    createdAt,
    text: [...text],
    media: [],
    preview: null,
    poll: null,
    counts,
    quote: null,
    isQuoteUnavailable: false,
    permalink: `https://example.org/${writer.handle}/${identifier}`,
    language: "English",
    isSensitive: false,
    isLiked: false,
    isReposted: false,
    isBookmarked: false,
  };
}

export function entry(written: Post): PostEntry {
  return {
    identifier: written.identifier,
    post: written,
    repostedBy: null,
    isPromoted: false,
    isPinned: false,
    line: null,
  };
}

const hiddenPhrases = [
  "Comment below and I will send it over",
  "Like if you agree, repost if you care",
  "This one simple trick changed everything",
  "Drop a word and I will reply with the link",
  "You will not believe what happened next",
  "Tag three people who need to see this",
  "Follow for more threads like this one",
  "Reply with your favourite and I will pick one",
  "Repost this to enter the giveaway",
  "Save this before it disappears",
  "The thread everyone is talking about",
  "Answer this and I will send the guide",
  "Bookmark this for later, you will need it",
  "Quote this with your own take",
];

export function baitEntries(): Filtered[] {
  return hiddenPhrases.map((phrase, position) => ({
    entry: {
      kind: "post",
      ...entry(
        post(
          `bait${position}`,
          author(`bait${position}`, "Growth Daily", `growthdaily${position}`),
          "2026-12-12T18:00:00Z",
          [words(phrase)],
          tally(0, 0, 0, null),
        ),
      ),
    },
    reason: { kind: "bait", phrase },
  }));
}

const preferences: Preferences = {
  theme: "dark",
  accent: "blue",
  font: "jakarta",
  codeFont: "jetbrains",
  textSize: "medium",
  disabledPlugins: ["bridge", "inspector", "assistant"],
  hiddenPosts: [],
  muted: [],
  filters: { enabled: ["ads", "bait", "words"], words: ["giveaway"], isShownInline: false },
  isOnboarded: true,
  isHistoryPaused: false,
  forYouReading: { positions: [], seen: null },
  followingReading: { positions: [], seen: null },
  digest: {
    accounts: [],
    keywords: [],
    isEngagementWeighted: true,
    areRepostsDemoted: false,
    areRepliesDemoted: false,
    authorLimit: 3,
  },
  caughtUpAt: null,
  layout: {
    isSidebarCollapsed: true,
    width: "comfortable",
    density: "comfortable",
    isContextOpen: false,
    isFocusMode: false,
    isReadingPositionRemembered: true,
    arrangement: "single",
    columns: [
      { kind: "home", tab: "forYou" },
      { kind: "notifications", tab: "all", mentions: { kind: "everyone" } },
    ],
  },
  assistant: {
    provider: "local",
    localAddress: "http://127.0.0.1:11434/v1",
    localModel: "",
    remoteAddress: "https://openrouter.ai/api/v1",
    remoteModel: "",
    language: "English",
  },
  assistantConsent: null,
};

export const snapshot: Snapshot = {
  session: "signedIn",
  connection: "online",
  surface: { kind: "home", tab: "forYou" },
  header: null,
  viewer,
  feed: { status: "ready", entries: [], filtered: [] },
  thread: null,
  preferences,
  trends: [],
  trendsUpdatedAt: null,
  pending: [],
  notice: null,
  outgoing: [],
  restorePosition: null,
  leftOff: null,
  caughtUp: null,
  kept: [],
  missed: null,
  digest: null,
  savedAt: null,
  savedPosts: null,
  unreadNotifications: 0,
  filteredThisWeek: { total: 0, counts: [] },
  translations: [],
  accounts: [
    {
      account: {
        identifier: "iris",
        handle: viewer,
        name: "Iris Calder",
        avatar: null,
      },
      unread: 0,
      isActive: true,
    },
  ],
  tray: { notifications: [], newPosts: 0, missed: null, pausedUntil: null },
};
