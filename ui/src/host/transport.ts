import type {
  Action,
  Article,
  AssistantEvent,
  AssistantSettings,
  AssistantTask,
  DigestRules,
  ExportFormat,
  FilterPreview,
  FilterSettings,
  FontCatalog,
  Found,
  Layout,
  Person,
  Portrait,
  Position,
  PostIdentifier,
  Snapshot,
  Surface,
  Video,
} from "@basalt/sdk";

export interface BridgeStatus {
  address: string;
  token: string;
  mcpConfiguration: string | null;
}

export interface Transport {
  snapshot(): Promise<Snapshot>;
  listen(listener: (snapshot: Snapshot) => void): Promise<() => void>;
  signIn(): Promise<void>;
  cancelSignIn(): Promise<void>;
  retryConnection(): Promise<void>;
  loadMore(): Promise<void>;
  open(surface: Surface): Promise<void>;
  keep(surfaces: readonly Surface[]): Promise<void>;
  act(action: Action): Promise<void>;
  browse(post: PostIdentifier): Promise<void>;
  portrait(handle: string): Promise<Portrait | null>;
  find(query: string): Promise<Found>;
  people(prefix: string, limit: number): Promise<readonly Person[]>;
  export(identifiers: readonly PostIdentifier[], format: ExportFormat): Promise<string>;
  exportThread(): Promise<string>;
  openLink(address: string): Promise<void>;
  image(address: string, size: number): string;
  video(video: Video, size: number): string;
  prefetchImages(sources: readonly string[]): Promise<void>;
  readArticle(address: string): Promise<Article>;
  exportArticle(address: string): Promise<string>;
  setTheme(theme: string): Promise<void>;
  setAccent(accent: string): Promise<void>;
  setFont(font: string): Promise<void>;
  setCodeFont(codeFont: string): Promise<void>;
  fonts(): Promise<FontCatalog>;
  setTextSize(textSize: string): Promise<void>;
  setDisabledPlugins(disabledPlugins: readonly string[]): Promise<void>;
  bridgeStatus(): Promise<BridgeStatus | null>;
  setBridgeEnabled(isEnabled: boolean): Promise<void>;
  regenerateBridgeToken(): Promise<void>;
  setLayout(layout: Layout): Promise<void>;
  rememberPosition(surface: Surface, positions: readonly Position[]): Promise<void>;
  acknowledgeRestore(surface: Surface): Promise<void>;
  openDigest(): Promise<void>;
  closeDigest(): Promise<void>;
  setDigestRules(rules: DigestRules): Promise<void>;
  markDigestSeen(): Promise<void>;
  setFilters(filters: FilterSettings): Promise<void>;
  filterPreview(): Promise<FilterPreview>;
  setWords(source: string, words: readonly string[]): Promise<void>;
  setHidden(post: PostIdentifier, isHidden: boolean): Promise<void>;
  setMuted(handle: string, isMuted: boolean): Promise<void>;
  recordArticle(): Promise<void>;
  filterHistory(query: string): Promise<void>;
  clearHistory(): Promise<void>;
  setHistoryPaused(isPaused: boolean): Promise<void>;
  finishOnboarding(): Promise<void>;
  setCollapsed(post: PostIdentifier, isCollapsed: boolean): Promise<void>;
  setAssistant(settings: AssistantSettings): Promise<void>;
  consentAssistant(): Promise<void>;
  assistantKey(): Promise<boolean>;
  saveAssistantKey(key: string): Promise<void>;
  deleteAssistantKey(): Promise<void>;
  runAssistant(task: AssistantTask, listener: (event: AssistantEvent) => void): Promise<void>;
  translatePost(post: PostIdentifier): Promise<void>;
  cancelAssistant(): Promise<void>;
  switchAccount(identifier: string): Promise<void>;
  addAccount(): Promise<void>;
  signOutAccount(identifier: string): Promise<void>;
  closeApp(): Promise<void>;
  painted(): Promise<void>;
}
