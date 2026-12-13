import type {
  Action,
  Article,
  AssistantEvent,
  AssistantFailure,
  AssistantSettings,
  AssistantTask,
  DigestRules,
  FilterSettings,
  Layout,
  PostIdentifier,
  Snapshot,
  Surface,
} from "@basalt/sdk";

import type { Transport } from "./transport";

export const snapshot: Snapshot = {
  session: "signedIn",
  connection: "online",
  surface: { kind: "home", tab: "forYou" },
  header: null,
  viewer: null,
  restorePosition: null,
  leftOff: null,
  caughtUp: null,
  missed: null,
  digest: null,
  thread: null,
  preferences: {
    theme: "light",
    accent: "blue",
    font: "jakarta",
    codeFont: "jetbrains",
    textSize: "medium",
    disabledPlugins: [],
    hiddenPosts: [],
    muted: [],
    filters: {
      enabled: ["ads", "bait", "words"],
      words: ["giveaway", "airdrop"],
      isShownInline: false,
    },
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
      localModel: "small-model",
      remoteAddress: "https://router.example.com/api/v1",
      remoteModel: "",
      language: "English",
    },
    assistantConsent: null,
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
        preview: null,
        poll: null,
        counts: { replies: 0, reposts: 0, quotes: 0, likes: 0, bookmarks: 0, views: null },
        quote: null,
        isQuoteUnavailable: false,
        permalink: "https://example.com",
        language: null,
        isSensitive: false,
        isLiked: false,
        isReposted: false,
        isBookmarked: false,
      },
    })),
    filtered: [],
  },
  trends: [],
  trendsUpdatedAt: null,
  pending: [],
  notice: null,
  outgoing: [],
  savedAt: null,
  savedPosts: null,
  unreadNotifications: 0,
  kept: [],
  filteredThisWeek: { total: 0, counts: [] },
  translations: [],
  accounts: [],
  tray: { notifications: [], newPosts: 0, missed: null, pausedUntil: null },
};

export function linkedArticle(address: string): Article {
  return {
    address,
    title: "A linked article",
    byline: null,
    published: null,
    site: "Example",
    image: null,
    blocks: [{ kind: "paragraph", inlines: [{ kind: "text", text: "Words worth reading." }] }],
    minutes: 1,
  };
}

export interface TransportDouble extends Transport {
  readonly opened: Surface[];
  readonly kept: (readonly Surface[])[];
  readonly prefetched: (readonly string[])[];
  readonly readArticles: string[];
  readonly exportedArticles: string[];
  readonly words: Map<string, readonly string[]>;
  readonly filters: FilterSettings[];
  readonly layouts: Layout[];
  readonly acted: Action[];
  readonly hidden: [string, boolean][];
  readonly muted: [string, boolean][];
  readonly history: string[];
  readonly isOnboardingFinished: boolean;
  readonly collapsed: [string, boolean][];
  readonly digestRequests: string[];
  readonly digestRules: DigestRules[];
  readonly accountRequests: string[];
  readonly assistant: {
    readonly tasks: AssistantTask[];
    readonly translated: PostIdentifier[];
    readonly settings: AssistantSettings[];
    refusal: AssistantFailure | null;
    consents: number;
    cancels: number;
    send(event: AssistantEvent): void;
  };
  emit(next: Snapshot): void;
}

export function createTransport(): TransportDouble {
  const words = new Map<string, readonly string[]>();
  const filters: FilterSettings[] = [];
  const layouts: Layout[] = [];
  const opened: Surface[] = [];
  const kept: (readonly Surface[])[] = [];
  const prefetched: (readonly string[])[] = [];
  const acted: Action[] = [];
  const hidden: [string, boolean][] = [];
  const muted: [string, boolean][] = [];
  const history: string[] = [];
  let isOnboardingFinished = false;
  const collapsed: [string, boolean][] = [];
  const digestRequests: string[] = [];
  const digestRules: DigestRules[] = [];
  const accountRequests: string[] = [];
  const readArticles: string[] = [];
  const exportedArticles: string[] = [];
  const listeners = new Set<(next: Snapshot) => void>();
  let assistantListener: ((event: AssistantEvent) => void) | null = null;
  const assistant: TransportDouble["assistant"] = {
    tasks: [],
    translated: [],
    settings: [],
    refusal: null,
    consents: 0,
    cancels: 0,
    send: (event) => assistantListener?.(event),
  };
  return {
    words,
    filters,
    assistant,
    get isOnboardingFinished() {
      return isOnboardingFinished;
    },
    layouts,
    opened,
    kept,
    prefetched,
    acted,
    hidden,
    muted,
    history,
    collapsed,
    accountRequests,
    digestRequests,
    digestRules,
    readArticles,
    exportedArticles,
    emit: (next) => listeners.forEach((listener) => listener(next)),
    snapshot: async () => snapshot,
    listen: async (listener) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    signIn: async () => {},
    cancelSignIn: async () => {},
    retryConnection: async () => {},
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
    portrait: async () => null,
    find: async () => ({ loaded: 0, matches: [] }),
    people: async () => [],
    export: async () => "",
    exportThread: async () => "",
    openLink: async () => {},
    image: (address) => address,
    video: (video) => video.source,
    prefetchImages: async (sources) => {
      prefetched.push(sources);
    },
    readArticle: async (address) => {
      readArticles.push(address);
      if (address.includes("unreachable")) throw "The site could not be reached.";
      return linkedArticle(address);
    },
    exportArticle: async (address) => {
      exportedArticles.push(address);
      return `# A linked article\n\n${address}\n`;
    },
    setTheme: async () => {},
    setAccent: async () => {},
    setFont: async () => {},
    setCodeFont: async () => {},
    fonts: async () => ({
      body: { curated: [{ identifier: "system", title: "System" }], installed: [] },
      code: { curated: [{ identifier: "mono", title: "SF Mono" }], installed: [] },
    }),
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
    openDigest: async () => {
      digestRequests.push("open");
    },
    closeDigest: async () => {
      digestRequests.push("close");
    },
    setDigestRules: async (rules) => {
      digestRules.push(rules);
    },
    markDigestSeen: async () => {
      digestRequests.push("seen");
    },
    setFilters: async (settings) => {
      filters.push(settings);
    },
    filterPreview: async () => ({ examined: 0, total: 0, counts: [] }),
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
    recordArticle: async () => {
      history.push("read");
    },
    filterHistory: async (query) => {
      history.push(`filter ${query}`);
    },
    clearHistory: async () => {
      history.push("clear");
    },
    setHistoryPaused: async (isPaused) => {
      history.push(isPaused ? "pause" : "resume");
    },
    finishOnboarding: async () => {
      isOnboardingFinished = true;
    },
    setCollapsed: async (post, isCollapsed) => {
      collapsed.push([post, isCollapsed]);
    },
    setAssistant: async (settings) => {
      assistant.settings.push(settings);
    },
    consentAssistant: async () => {
      assistant.consents += 1;
      assistant.refusal = null;
    },
    assistantKey: async () => false,
    saveAssistantKey: async () => {},
    deleteAssistantKey: async () => {},
    runAssistant: async (task, listener) => {
      assistant.tasks.push(task);
      if (assistant.refusal) throw assistant.refusal;
      assistantListener = listener;
    },
    translatePost: async (post) => {
      assistant.translated.push(post);
    },
    cancelAssistant: async () => {
      assistant.cancels += 1;
    },
    switchAccount: async (identifier) => {
      accountRequests.push(`switch ${identifier}`);
    },
    addAccount: async () => {
      accountRequests.push("add");
    },
    signOutAccount: async (identifier) => {
      accountRequests.push(`sign out ${identifier}`);
    },
    closeApp: async () => {},
    painted: async () => {},
  };
}
