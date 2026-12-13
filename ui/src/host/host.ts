import type {
  Action,
  Context,
  Destination,
  DigestRules,
  Disposable,
  EntryIdentifier,
  FilterSettings,
  FontCatalog,
  Listener,
  Media,
  Panel,
  Plugin,
  Post,
  PostIdentifier,
  Route,
  Snapshot,
  Summarizer,
  Surface,
  Theme,
} from "@basalt/sdk";
import { digestEntries, feedOf, isSameSurface, shownSurface, surfaceKey } from "@basalt/sdk";

import { columnOf } from "./arrangement";
import { createAssistant, type Assistant } from "./assistant";
import { createCommands, type ListedCommand } from "./commands";
import { applyFonts, applyTheme } from "./document";
import { createFind, type Find } from "@/find/state";
import { createHover, type Hover } from "./hover";
import { createLinked, readableLink, type LinkedArticle } from "./linked";
import { createLive } from "./live";
import { createNavigation } from "./navigation";
import { findPost } from "./posts";
import { createPrefetch, type Prefetch } from "./prefetch";
import { createNotices, type Notices } from "./notice";
import { reconcileSnapshot } from "./reconcile";
import type { Report } from "./report";
import { createScope } from "./scope";
import { createStore, type Store } from "./store";
import { createThemes } from "./themes";
import type { Transport } from "./transport";

interface HintMode {
  readonly isActive: boolean;
  readonly prefix: string;
}

export interface JustHidden {
  readonly post: PostIdentifier;
  readonly revision: number;
}

export interface ApplicationHost {
  readonly snapshot: Snapshot;
  subscribe(listener: Listener<Snapshot>): Disposable;
  readonly commands: {
    readonly recent: readonly string[];
    list(): readonly ListedCommand[];
    bound(chord: string): ListedCommand | undefined;
    hasPrefix(prefix: string): boolean;
    run(identifier: string): Promise<void>;
  };
  readonly themes: {
    readonly current: Theme | undefined;
    list(): readonly Theme[];
    apply(identifier: string): Promise<void>;
  };
  readonly feed: Context["feed"] & {
    readonly request: number;
    subscribe(listener: Listener<number>): Disposable;
    subscribeReading(listener: Listener<"up" | "down" | "bottom">): Disposable;
  };
  readonly notice: Notices;
  readonly media: Context["media"] & {
    readonly current: { items: Media[]; position: number; revision: number } | null;
    subscribe(
      listener: Listener<{ items: Media[]; position: number; revision: number } | null>,
    ): Disposable;
    close(): void;
  };
  readonly palette: Context["palette"] & {
    readonly isOpen: boolean;
    subscribe(listener: Listener<boolean>): Disposable;
  };
  readonly actions: Context["actions"] & {
    readonly composing: PostIdentifier | null;
    close(): void;
    subscribe(listener: Listener<PostIdentifier | null>): Disposable;
  };
  readonly selection: Context["selection"] & {
    subscribe(listener: Listener<EntryIdentifier | null>): Disposable;
    forSurface(surface: Surface): EntryIdentifier | null;
  };
  readonly expanded: Store<ReadonlySet<EntryIdentifier>>;
  readonly revealed: Store<ReadonlySet<EntryIdentifier>>;
  readonly pane: Store<PostIdentifier | null>;
  readonly panels: Context["panels"] & {
    readonly open: Panel | null;
    subscribe(listener: Listener<Panel | null>): Disposable;
  };
  readonly navigation: Context["navigation"] & {
    subscribe(listener: Listener<Route>): Disposable;
  };
  readonly layout: Context["layout"];
  readonly app: Context["app"];
  readonly accounts: Context["accounts"];
  readonly digest: Context["digest"] & {
    readonly summarizer: Summarizer | null;
    subscribe(listener: Listener<Summarizer | null>): Disposable;
    setRules(change: Partial<DigestRules>): Promise<void>;
  };
  readonly filter: Pick<Context["filter"], "setHidden" | "setMuted"> & {
    setRules(filters: FilterSettings): Promise<void>;
  };
  readonly justHidden: Store<JustHidden | null>;
  readonly conversation: Context["conversation"];
  readonly share: Context["share"];
  readonly reader: Context["reader"] & {
    readonly isOpen: boolean;
    close(): void;
    copy(): Promise<void>;
    request(): void;
    subscribe(listener: Listener<boolean>): Disposable;
  };
  readonly history: Context["history"] & {
    readonly query: string;
    filter(query: string): Promise<void>;
  };
  readonly inspector: Context["inspector"] & {
    readonly isOpen: boolean;
    close(): void;
    subscribe(listener: Listener<boolean>): Disposable;
  };
  readonly bridge: NonNullable<Context["bridge"]> & { settled(): Promise<void> };
  readonly assistant: Assistant;
  readonly hover: Hover;
  readonly find: Find;
  readonly prefetch: Prefetch;
  readonly copied: Store<boolean>;
  readonly appearance: {
    setAccent(accent: string): Promise<void>;
    setFont(font: string): Promise<void>;
    setCodeFont(codeFont: string): Promise<void>;
    fonts(): Promise<FontCatalog>;
    setTextSize(textSize: string): Promise<void>;
  };
  readonly plugins: {
    list(): readonly Plugin[];
    setEnabled(identifier: string, isEnabled: boolean): Promise<void>;
  };
  readonly links: Context["links"] & {
    readonly current: LinkedArticle | null;
    readonly isEnabled: boolean;
    open(address: string): Promise<void>;
    read(address: string): void;
    close(): void;
    subscribe(listener: Listener<LinkedArticle | null>): Disposable;
  };
  readonly transport: Transport;
  readonly failure: Store<string | null>;
  readonly pendingKeys: Store<string | null>;
  readonly hints: {
    readonly state: Store<HintMode>;
    toggle(): void;
    dismiss(): void;
    setPrefix(prefix: string): void;
  };
  start(): Promise<void>;
  activate(plugins: readonly Plugin[]): Disposable;
}

const initial: Snapshot = {
  session: "starting",
  connection: "online",
  surface: { kind: "home", tab: "forYou" },
  header: null,
  viewer: null,
  restorePosition: null,
  leftOff: null,
  caughtUp: null,
  missed: null,
  digest: null,
  feed: { status: "loading", entries: [], filtered: [] },
  thread: null,
  trends: [],
  trendsUpdatedAt: null,
  pending: [],
  notice: null,
  outgoing: [],
  savedAt: null,
  savedPosts: null,
  unreadNotifications: 0,
  preferences: {
    theme: "dark",
    accent: "blue",
    font: "jakarta",
    codeFont: "jetbrains",
    textSize: "medium",
    disabledPlugins: ["bridge", "inspector", "assistant"],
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
      localModel: "",
      remoteAddress: "https://openrouter.ai/api/v1",
      remoteModel: "",
      language: "English",
    },
    assistantConsent: null,
  },
  kept: [],
  filteredThisWeek: { total: 0, counts: [] },
  translations: [],
  accounts: [],
  tray: { notifications: [], newPosts: 0, missed: null, pausedUntil: null },
};

type Toggle = { flag: (post: Post) => boolean; on: Action["kind"]; off: Action["kind"] };

const toggles = {
  like: { flag: (post) => post.isLiked, on: "like", off: "unlike" },
  repost: { flag: (post) => post.isReposted, on: "repost", off: "undoRepost" },
  bookmark: { flag: (post) => post.isBookmarked, on: "bookmark", off: "removeBookmark" },
} satisfies Record<string, Toggle>;

function clamp(position: number, length: number): number {
  return Math.max(0, Math.min(length - 1, position));
}

export function createHost(transport: Transport, report: Report = () => {}): ApplicationHost {
  const snapshot = createStore<Snapshot>(initial);
  const selections = createStore<ReadonlyMap<string, EntryIdentifier | null>>(new Map());
  const expanded = createStore<ReadonlySet<EntryIdentifier>>(new Set());
  const revealed = createStore<ReadonlySet<EntryIdentifier>>(new Set());
  const latest = createStore(0);
  const reading = new Set<Listener<"up" | "down" | "bottom">>();
  const panel = createStore<Panel | null>(null);
  const palette = createStore(false);
  const reader = createStore(false);
  const inspector = createStore(false);
  const linked = createLinked(transport);
  const assistant = createAssistant(transport);
  const failure = createStore<string | null>(null);
  const pendingKeys = createStore<string | null>(null);
  const hintsStore = createStore<HintMode>({ isActive: false, prefix: "" });
  const media = createStore<{ items: Media[]; position: number; revision: number } | null>(null);
  let mediaRevision = 0;
  const copied = createStore(false);
  let copiedTimer: ReturnType<typeof setTimeout> | undefined;
  const justHidden = createStore<JustHidden | null>(null);
  let hideRevision = 0;
  const composing = createStore<PostIdentifier | null>(null);
  const summarizers = createStore<readonly Summarizer[]>([]);
  const navigation = createNavigation(() => snapshot.value.viewer);
  const commands = createCommands(report);
  const themes = createThemes(report);
  const notices = createNotices(() => ({
    surface: snapshot.value.surface,
    entries: snapshot.value.feed.entries,
  }));
  const activePlugins = new Set<string>();
  const registeredPlugins = new Map<string, { plugin: Plugin; activation?: Disposable }>();
  const pendingPlugins = new Map<string, { isEnabled: boolean; version: number }>();
  let pluginWrites = Promise.resolve();
  let bridgeTransition = Promise.resolve();
  let pluginVersion = 0;
  let writingPluginVersion = 0;
  let readerRequest: Surface | null = null;
  let historyQuery = "";
  let isDigestOpen = false;
  let recentCommands: readonly string[] = [];

  const isDigestShown = () =>
    navigation.route.value.destination === "digest" && navigation.route.value.stack.length === 0;
  const focusedKey = () => {
    if (isDigestShown()) return "digest";
    const surface = shownSurface(navigation.route.value);
    return surface === null ? null : surfaceKey(surface);
  };
  const focusedEntries = () =>
    isDigestShown()
      ? digestEntries(snapshot.value)
      : (feedOf(snapshot.value, shownSurface(navigation.route.value))?.entries ?? []);
  const selectionOf = (surface: Surface) => selections.value.get(surfaceKey(surface)) ?? null;
  const selected = () => {
    const key = focusedKey();
    return key === null ? null : (selections.value.get(key) ?? null);
  };
  const isCovered = () => reader.value || linked.current.value !== null;
  const isLinksEnabled = () => !snapshot.value.preferences.disabledPlugins.includes("links");
  const chooseSelection = (value: EntryIdentifier | null) => {
    const key = focusedKey();
    if (key === null || (selections.value.get(key) ?? null) === value) return;
    const next = new Map(selections.value);
    next.set(key, value);
    selections.set(next);
  };
  const leaveDigest = () => {
    if (navigation.route.value.destination === "digest") navigation.go("home");
  };
  const publish = (next: Snapshot) => {
    const previouslyDisabled = snapshot.value.preferences.disabledPlugins;
    const disabledPlugins = new Set(next.preferences.disabledPlugins);
    for (const [identifier, { isEnabled, version }] of pendingPlugins) {
      if (version <= writingPluginVersion && disabledPlugins.has(identifier) !== isEnabled)
        pendingPlugins.delete(identifier);
      else if (isEnabled) disabledPlugins.delete(identifier);
      else disabledPlugins.add(identifier);
    }
    next = { ...next, preferences: { ...next.preferences, disabledPlugins: [...disabledPlugins] } };
    if (!next.thread || disabledPlugins.has("reader")) reader.set(false);
    if (disabledPlugins.has("inspector")) inspector.set(false);
    if (disabledPlugins.has("history")) leaveHistory();
    if (disabledPlugins.has("digest")) leaveDigest();
    if (disabledPlugins.has("links")) linked.close();
    if (disabledPlugins.has("assistant") && assistant.current.phase !== "closed")
      void assistant.close();
    if (typeof document !== "undefined") {
      document.documentElement.dataset.accent = next.preferences.accent;
      document.documentElement.dataset.textSize = next.preferences.textSize;
    }
    applyFonts(next.preferences.font, next.preferences.codeFont);
    snapshot.set(reconcileSnapshot(snapshot.value, next));
    fulfillReader();
    if (disabledPlugins.has("focus") && snapshot.value.preferences.layout.isFocusMode)
      void host.layout.update({ isFocusMode: false });
    for (const record of registeredPlugins.values()) {
      const isEnabled =
        record.plugin.isRequired ||
        !next.preferences.disabledPlugins.includes(record.plugin.identifier);
      if (!isEnabled && record.activation) {
        const currentTheme = themes.find(snapshot.value.preferences.theme);
        record.activation.dispose();
        delete record.activation;
        if (currentTheme && !themes.find(currentTheme.identifier)) void host.themes.apply("dark");
      } else if (
        isEnabled &&
        !record.activation &&
        previouslyDisabled.includes(record.plugin.identifier)
      ) {
        const activation = start(record.plugin);
        if (activation) record.activation = activation;
      }
    }
    notices.sync();
  };

  const attempt = async (action: () => Promise<void>, message: string) => {
    try {
      await action();
    } catch {
      failure.set(message);
    }
  };

  const act = (action: Action) =>
    attempt(() => transport.act(action), "That action could not be started.");

  const toggle =
    ({ flag, on, off }: Toggle) =>
    async (identifier: PostIdentifier) => {
      const post = findPost(snapshot.value, identifier);
      if (!post) return;
      const kind = flag(post) ? off : on;
      if (kind === "reply") return;
      await act({ kind, identifier });
    };

  const publishWords = (source: string, words: readonly string[]) =>
    void attempt(() => transport.setWords(source, words), "The filter could not be updated.");

  const live = createLive({
    route: () => navigation.route.value,
    snapshot: () => snapshot.value,
    selection: selectionOf,
    open: (surface) =>
      void attempt(() => transport.open(surface), "That page could not be opened."),
    keep: (surfaces) => void transport.keep(surfaces).catch(() => {}),
    schedule: (run, delay) => {
      const timer = setTimeout(run, delay);
      return () => clearTimeout(timer);
    },
  });
  navigation.route.subscribe(live.navigate);
  snapshot.subscribe(live.refresh);
  selections.subscribe(live.follow);
  const openReader = () => {
    reader.set(true);
    void transport
      .recordArticle()
      .catch((cause: unknown) => report("The article could not be added to history.", cause));
  };
  const fulfillReader = () => {
    const { thread, surface, preferences } = snapshot.value;
    if (
      readerRequest === null ||
      thread === null ||
      preferences.disabledPlugins.includes("reader") ||
      !isSameSurface(surface, readerRequest) ||
      !isSameSurface(shownSurface(navigation.route.value), readerRequest)
    )
      return;
    readerRequest = null;
    openReader();
  };
  const leaveHistory = () => {
    if (navigation.route.value.destination === "history") navigation.go("home");
  };
  navigation.route.subscribe((route) => {
    reader.set(false);
    if (!isSameSurface(shownSurface(route), readerRequest)) readerRequest = null;
  });
  navigation.route.subscribe(() => {
    const isShown = navigation.route.value.destination === "digest";
    if (isShown === isDigestOpen) return;
    isDigestOpen = isShown;
    void (isShown
      ? attempt(() => transport.openDigest(), "What you missed could not be opened.")
      : attempt(() => transport.closeDigest(), "What you missed could not be closed."));
  });
  navigation.route.subscribe(() => linked.close());
  const find = createFind({
    find: (query) => transport.find(query),
    select: (entry) => chooseSelection(entry),
  });
  snapshot.subscribe(() => find.refresh());
  navigation.route.subscribe(() => find.close());
  const hover = createHover((handle) => transport.portrait(handle));
  const prefetch = createPrefetch((sources) => transport.prefetchImages(sources));
  navigation.route.subscribe(() => hover.dismiss());
  snapshot.subscribe(() => navigation.viewerArrived());

  const start = (plugin: Plugin): Disposable | undefined => {
    if (activePlugins.has(plugin.identifier)) {
      report(`The plugin "${plugin.identifier}" was ignored: it is already active.`);
      return undefined;
    }
    activePlugins.add(plugin.identifier);
    const scope = createScope(plugin, { host, commands, themes, report, publishWords });
    let isRunning = true;
    const stop = () => {
      if (!isRunning) return;
      isRunning = false;
      scope.dispose();
      activePlugins.delete(plugin.identifier);
    };
    const fail = (cause: unknown) => {
      report(`The plugin "${plugin.identifier}" failed to start and was stopped.`, cause);
      stop();
    };
    try {
      void Promise.resolve(plugin.setup(scope.context)).catch(fail);
    } catch (cause) {
      fail(cause);
      return undefined;
    }
    return { dispose: stop };
  };

  const host: ApplicationHost = {
    transport,
    find,
    hover,
    prefetch,
    filter: {
      setHidden: (post, isHidden) =>
        attempt(async () => {
          await transport.setHidden(post, isHidden);
          justHidden.set(isHidden ? { post, revision: ++hideRevision } : null);
        }, "The filter could not be updated."),
      setMuted: (handle, isMuted) =>
        attempt(() => transport.setMuted(handle, isMuted), "The filter could not be updated."),
      setRules: (filters) =>
        attempt(() => transport.setFilters(filters), "The filter could not be updated."),
    },
    conversation: {
      setCollapsed: (post, isCollapsed) =>
        attempt(
          () => transport.setCollapsed(post, isCollapsed),
          "The replies could not be folded.",
        ),
    },
    failure,
    pendingKeys,
    hints: {
      state: hintsStore,
      toggle() {
        hintsStore.set({ isActive: !hintsStore.value.isActive, prefix: "" });
      },
      dismiss() {
        if (hintsStore.value.isActive) hintsStore.set({ isActive: false, prefix: "" });
      },
      setPrefix(prefix) {
        hintsStore.set({ isActive: true, prefix });
      },
    },
    copied,
    justHidden,
    assistant,
    inspector: {
      get isOpen() {
        return inspector.value;
      },
      subscribe: inspector.subscribe,
      close: () => inspector.set(false),
      toggle: () => {
        if (inspector.value) inspector.set(false);
        else if (
          focusedEntries().some((entry) => entry.identifier === selected() && entry.kind === "post")
        )
          inspector.set(true);
      },
    },
    reader: {
      get isOpen() {
        return reader.value;
      },
      subscribe: reader.subscribe,
      close: () => reader.set(false),
      copy: () =>
        reader.value
          ? attempt(
              () => host.share.copy(transport.exportThread()),
              "The article could not be copied.",
            )
          : Promise.resolve(),
      toggle: () => {
        const surface = shownSurface(navigation.route.value);
        if (!snapshot.value.thread || !isSameSurface(surface, snapshot.value.surface)) return;
        if (reader.value) reader.set(false);
        else openReader();
      },
      request: () => {
        readerRequest = shownSurface(navigation.route.value);
        fulfillReader();
      },
    },
    history: {
      get isPaused() {
        return snapshot.value.preferences.isHistoryPaused;
      },
      get query() {
        return historyQuery;
      },
      filter(query) {
        historyQuery = query;
        return attempt(() => transport.filterHistory(query), "History could not be searched.");
      },
      clear: () => attempt(() => transport.clearHistory(), "History could not be cleared."),
      async setPaused(isPaused) {
        const { preferences } = snapshot.value;
        snapshot.set({
          ...snapshot.value,
          preferences: { ...preferences, isHistoryPaused: isPaused },
        });
        await attempt(
          () => transport.setHistoryPaused(isPaused),
          "The history setting could not be saved.",
        );
      },
    },
    bridge: {
      start() {
        bridgeTransition = bridgeTransition
          .then(() => transport.setBridgeEnabled(true))
          .catch((cause: unknown) => {
            report("The local bridge could not be started.", cause);
            failure.set("The local bridge could not be started.");
          });
        return {
          dispose: () => {
            bridgeTransition = bridgeTransition
              .then(() => transport.setBridgeEnabled(false))
              .catch((cause: unknown) => {
                report("The local bridge could not be stopped.", cause);
                failure.set("The local bridge could not be stopped.");
              });
          },
        };
      },
      settled: () => bridgeTransition,
    },
    share: {
      export: (identifiers, format) => transport.export(identifiers, format),
      async copy(text) {
        if (typeof ClipboardItem === "undefined") {
          await navigator.clipboard.writeText(await text);
        } else {
          const contents = Promise.resolve(text).then(
            (value) => new Blob([value], { type: "text/plain" }),
          );
          await navigator.clipboard.write([new ClipboardItem({ "text/plain": contents })]);
        }
        copied.set(true);
        clearTimeout(copiedTimer);
        copiedTimer = setTimeout(() => copied.set(false), 2000);
      },
    },
    get snapshot() {
      return snapshot.value;
    },
    subscribe: snapshot.subscribe,
    commands: {
      get recent() {
        return recentCommands;
      },
      list: () => {
        const listed = commands.list();
        if (!reader.value || !commands.find("reader.copy")) return listed;
        return listed.map((command) => {
          if (command.identifier === "reader.copy") return { ...command, keys: ["mod+shift+c"] };
          if (command.identifier === "share.json")
            return { ...command, keys: command.keys.filter((key) => key !== "mod+shift+c") };
          return command;
        });
      },
      bound: (chord) =>
        reader.value && chord === "mod+shift+c"
          ? (commands.find("reader.copy") ?? commands.bound(chord))
          : commands.bound(chord),
      hasPrefix: commands.hasPrefix,
      async run(identifier) {
        const command = commands.find(identifier);
        if (!command) return;
        if (identifier !== "palette.toggle")
          recentCommands = [
            identifier,
            ...recentCommands.filter((recent) => recent !== identifier),
          ].slice(0, 5);
        try {
          await command.run();
        } catch (cause) {
          report(`The command "${identifier}" failed.`, cause);
          failure.set("That command did not finish.");
        }
      },
    },
    themes: {
      get current() {
        return themes.find(snapshot.value.preferences.theme);
      },
      list: themes.list,
      async apply(identifier) {
        const theme = themes.find(identifier) ??
          themes.find("dark") ?? {
            identifier: "dark",
            title: "Dark",
            appearance: "dark" as const,
          };
        const { preferences } = snapshot.value;
        snapshot.set({
          ...snapshot.value,
          preferences: { ...preferences, theme: theme.identifier },
        });
        applyTheme(theme);
        await attempt(() => transport.setTheme(theme.identifier), "The theme could not be saved.");
      },
    },
    feed: {
      loadMore: () => {
        live.hold();
        return attempt(() => transport.loadMore(), "More posts could not be loaded.");
      },
      browse: (post) => attempt(() => transport.browse(post), "The post could not be opened."),
      toTop() {
        latest.set(latest.value + 1);
      },
      page: (direction) => reading.forEach((listener) => listener(direction)),
      toBottom: () => reading.forEach((listener) => listener("bottom")),
      subscribeReading(listener) {
        reading.add(listener);
        return { dispose: () => void reading.delete(listener) };
      },
      get request() {
        return latest.value;
      },
      subscribe: latest.subscribe,
    },
    notice: notices,
    media: {
      get current() {
        return media.value;
      },
      subscribe: media.subscribe,
      open(items, position) {
        if (items.length)
          media.set({ items, position: clamp(position, items.length), revision: ++mediaRevision });
      },
      close: () => media.set(null),
    },
    palette: {
      get isOpen() {
        return palette.value;
      },
      close: () => palette.set(false),
      toggle: () => palette.set(!palette.value),
      subscribe: palette.subscribe,
    },
    actions: {
      like: toggle(toggles.like),
      repost: toggle(toggles.repost),
      bookmark: toggle(toggles.bookmark),
      reply: (identifier, text) => act({ kind: "reply", identifier, text }),
      compose: (identifier) => composing.set(identifier),
      get composing() {
        return composing.value;
      },
      close: () => composing.set(null),
      subscribe: composing.subscribe,
    },
    links: {
      open: (address) =>
        attempt(() => transport.openLink(address), "The link could not be opened."),
      get current() {
        return linked.current.value;
      },
      get isEnabled() {
        return isLinksEnabled();
      },
      subscribe: linked.current.subscribe,
      read: (address) => {
        if (!isLinksEnabled()) return;
        hover.dismiss();
        void linked.read(address);
      },
      close: linked.close,
      toggle: () => {
        if (linked.current.value !== null) {
          linked.close();
          return;
        }
        if (reader.value) return;
        const entry = focusedEntries().find((candidate) => candidate.identifier === selected());
        const address = entry?.kind === "post" ? readableLink(entry.post) : null;
        if (address !== null) host.links.read(address);
      },
      copy: () => {
        const shown = linked.current.value;
        return shown?.status === "ready"
          ? attempt(
              () => host.share.copy(transport.exportArticle(shown.address)),
              "The article could not be copied.",
            )
          : Promise.resolve();
      },
    },
    selection: {
      get current() {
        return isCovered() ? null : selected();
      },
      set: (value) => {
        if (!isCovered()) chooseSelection(value);
      },
      subscribe: (listener) => selections.subscribe(() => listener(selected())),
      forSurface: selectionOf,
      isExpanded: (entry) => expanded.value.has(entry),
      toggleExpanded(entry) {
        const next = new Set(expanded.value);
        if (!next.delete(entry)) next.add(entry);
        expanded.set(next);
      },
      move(offset) {
        if (isCovered()) return;
        const entries = focusedEntries();
        if (entries.length === 0) return;
        const current = entries.findIndex((entry) => entry.identifier === selected());
        const origin = offset < 0 ? entries.length : -1;
        const target = entries[clamp((current < 0 ? origin : current) + offset, entries.length)];
        if (!target) return;
        chooseSelection(target.identifier);
      },
    },
    panels: {
      get open() {
        return panel.value;
      },
      toggle: (next) => panel.set(panel.value === next ? null : next),
      subscribe: panel.subscribe,
    },
    expanded,
    revealed,
    pane: live.pane,
    navigation: {
      get current() {
        return navigation.route.value;
      },
      go: (destination: Destination, surface?: Surface) => {
        if (
          destination === "digest" &&
          snapshot.value.preferences.disabledPlugins.includes("digest")
        )
          return;
        navigation.go(destination, surface);
      },
      open: navigation.open,
      select(surface) {
        const route = navigation.route.value;
        const { arrangement, columns } = snapshot.value.preferences.layout;
        const position =
          arrangement === "columns" && route.stack.length === 0 ? columnOf(route, columns) : -1;
        navigation.select(surface);
        if (position >= 0)
          void host.layout.update({
            columns: columns.map((column, index) => (index === position ? surface : column)),
          });
      },
      back: navigation.back,
      subscribe: navigation.route.subscribe,
    },
    layout: {
      async update(change) {
        const { preferences } = snapshot.value;
        const layout = { ...preferences.layout, ...change };
        snapshot.set({ ...snapshot.value, preferences: { ...preferences, layout } });
        await attempt(() => transport.setLayout(layout), "The layout could not be saved.");
      },
    },
    app: {
      close: () => attempt(() => transport.closeApp(), "Basalt could not be closed just now."),
    },
    accounts: {
      switchTo: (identifier) =>
        attempt(
          () => transport.switchAccount(identifier),
          "Basalt could not switch to that account.",
        ),
      add: () => attempt(() => transport.addAccount(), "Basalt could not add another account."),
      signOut: (identifier) =>
        attempt(
          () => transport.signOutAccount(identifier),
          "Basalt could not sign out of that account.",
        ),
    },
    digest: {
      get summarizer() {
        return summarizers.value.at(-1) ?? null;
      },
      subscribe: (listener) => summarizers.subscribe((list) => listener(list.at(-1) ?? null)),
      summarize(summarizer) {
        const registered: Summarizer = async (digest, signal) => summarizer(digest, signal);
        summarizers.set([...summarizers.value, registered]);
        return {
          dispose: () =>
            summarizers.set(summarizers.value.filter((candidate) => candidate !== registered)),
        };
      },
      async setRules(change) {
        const { preferences } = snapshot.value;
        const digest = { ...preferences.digest, ...change };
        snapshot.set({ ...snapshot.value, preferences: { ...preferences, digest } });
        await attempt(
          () => transport.setDigestRules(digest),
          "Your choices for what you missed could not be saved.",
        );
      },
      async markSeen() {
        try {
          await transport.markDigestSeen();
        } catch {
          failure.set("Home could not be marked as seen.");
          return;
        }
        navigation.go("home");
        latest.set(latest.value + 1);
      },
    },
    appearance: {
      async setTextSize(textSize) {
        if (typeof document !== "undefined") document.documentElement.dataset.textSize = textSize;
        const { preferences } = snapshot.value;
        snapshot.set({ ...snapshot.value, preferences: { ...preferences, textSize } });
        await attempt(() => transport.setTextSize(textSize), "The text size could not be saved.");
      },
      async setFont(font) {
        const { preferences } = snapshot.value;
        applyFonts(font, preferences.codeFont);
        snapshot.set({ ...snapshot.value, preferences: { ...preferences, font } });
        await attempt(() => transport.setFont(font), "The font could not be saved.");
      },
      async setCodeFont(codeFont) {
        const { preferences } = snapshot.value;
        applyFonts(preferences.font, codeFont);
        snapshot.set({ ...snapshot.value, preferences: { ...preferences, codeFont } });
        await attempt(() => transport.setCodeFont(codeFont), "The code font could not be saved.");
      },
      fonts: () => transport.fonts(),
      async setAccent(accent) {
        if (typeof document !== "undefined") document.documentElement.dataset.accent = accent;
        const { preferences } = snapshot.value;
        snapshot.set({ ...snapshot.value, preferences: { ...preferences, accent } });
        await attempt(() => transport.setAccent(accent), "The accent could not be saved.");
      },
    },
    plugins: {
      list: () => [...registeredPlugins.values()].map(({ plugin }) => plugin),
      async setEnabled(identifier, isEnabled) {
        const record = registeredPlugins.get(identifier);
        if (!record || record.plugin.isRequired) return;
        if (identifier === "bridge") {
          pluginWrites = pluginWrites.then(async () => {
            const previous = !snapshot.value.preferences.disabledPlugins.includes(identifier);
            const disabledPlugins = snapshot.value.preferences.disabledPlugins.filter(
              (item) => item !== identifier,
            );
            if (!isEnabled) disabledPlugins.push(identifier);
            const version = ++pluginVersion;
            pendingPlugins.set(identifier, { isEnabled: previous, version });
            try {
              await transport.setDisabledPlugins(disabledPlugins);
              pendingPlugins.delete(identifier);
              publish({
                ...snapshot.value,
                preferences: { ...snapshot.value.preferences, disabledPlugins },
              });
              await bridgeTransition;
            } catch {
              pendingPlugins.delete(identifier);
              failure.set("The plugins could not be saved.");
            }
          });
          await pluginWrites;
          return;
        }
        const { preferences } = snapshot.value;
        const disabledPlugins = preferences.disabledPlugins.filter((item) => item !== identifier);
        if (!isEnabled) disabledPlugins.push(identifier);
        const version = ++pluginVersion;
        pendingPlugins.set(identifier, { isEnabled, version });
        if (isEnabled && !record.activation) {
          const activation = start(record.plugin);
          if (activation) record.activation = activation;
        }
        if (!isEnabled) {
          if (identifier === "reader") reader.set(false);
          if (identifier === "inspector") inspector.set(false);
          if (identifier === "history") leaveHistory();
          if (identifier === "digest") leaveDigest();
          if (identifier === "links") linked.close();
          if (identifier === "assistant") void assistant.close();
          const currentTheme = themes.find(preferences.theme);
          record.activation?.dispose();
          delete record.activation;
          if (currentTheme && !themes.find(currentTheme.identifier)) void host.themes.apply("dark");
        }
        snapshot.set({
          ...snapshot.value,
          preferences: { ...snapshot.value.preferences, disabledPlugins },
        });
        if (!isEnabled && identifier === "focus" && snapshot.value.preferences.layout.isFocusMode)
          await host.layout.update({ isFocusMode: false });
        pluginWrites = pluginWrites.then(async () => {
          await bridgeTransition;
          writingPluginVersion = version;
          return attempt(
            () => transport.setDisabledPlugins(disabledPlugins),
            "The plugins could not be saved.",
          );
        });
        await pluginWrites;
      },
    },
    activate(plugins) {
      const registered: string[] = [];
      for (const plugin of plugins) {
        if (registeredPlugins.has(plugin.identifier)) {
          report(`The plugin "${plugin.identifier}" was ignored: it is already active.`);
          continue;
        }
        const record: { plugin: Plugin; activation?: Disposable } = { plugin };
        registeredPlugins.set(plugin.identifier, record);
        registered.push(plugin.identifier);
        if (
          plugin.isRequired ||
          !snapshot.value.preferences.disabledPlugins.includes(plugin.identifier)
        ) {
          const activation = start(plugin);
          if (activation) record.activation = activation;
        }
      }
      return {
        dispose: () => {
          for (const identifier of registered) {
            registeredPlugins.get(identifier)?.activation?.dispose();
            registeredPlugins.delete(identifier);
          }
        },
      };
    },
    async start() {
      let received = false;
      await attempt(async () => {
        await transport.listen((next) => {
          received = true;
          publish(next);
        });
        const first = await transport.snapshot();
        if (!received) publish(first);
      }, "Basalt could not reach its core. Restart the app.");
      live.navigate();
    },
  };
  return host;
}
