import { Channel, convertFileSrc, invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { openUrl } from "@tauri-apps/plugin-opener";
import type {
  Article,
  AssistantEvent,
  FilterPreview,
  FontCatalog,
  Portrait,
  Published,
  Snapshot,
  Update,
} from "@basalt/sdk";
import type { BridgeStatus, Transport } from "./transport";
import { applyUpdate } from "./update";

let published: Published | null = null;
let early: Update[] = [];
let resyncing: Promise<void> | null = null;
const listeners = new Set<(snapshot: Snapshot) => void>();

function notify(snapshot: Snapshot) {
  listeners.forEach((listener) => listener(snapshot));
}

function catchUp(current: Published, updates: readonly Update[]): Published | null {
  let caughtUp = current;
  for (const update of updates) {
    const applied = applyUpdate(caughtUp, update);
    if (applied === "gap") return null;
    if (applied !== "stale") caughtUp = applied;
  }
  return caughtUp;
}

async function fetchPublished(): Promise<Published> {
  for (;;) {
    const fetched = await invoke<Published>("snapshot");
    const base = published !== null && published.revision >= fetched.revision ? published : fetched;
    const caughtUp = catchUp(base, early);
    if (caughtUp !== null) {
      early = [];
      published = caughtUp;
      return caughtUp;
    }
  }
}

function resync() {
  resyncing ??= fetchPublished()
    .then((fetched) => notify(fetched.snapshot))
    .catch(() => undefined)
    .finally(() => {
      resyncing = null;
    });
}

function receive(update: Update) {
  if (published === null || resyncing !== null) {
    early.push(update);
    return;
  }
  const applied = applyUpdate(published, update);
  if (applied === "stale") return;
  if (applied === "gap") {
    early.push(update);
    resync();
    return;
  }
  published = applied;
  notify(applied.snapshot);
}

export const tauri: Transport = {
  snapshot: async () => (await fetchPublished()).snapshot,
  listen: async (listener) => {
    listeners.add(listener);
    const unlisten = await listen<Update>("update", (event) => receive(event.payload));
    return () => {
      listeners.delete(listener);
      unlisten();
    };
  },
  signIn: () => invoke("sign_in"),
  cancelSignIn: () => invoke("cancel_sign_in"),
  retryConnection: () => invoke("retry_connection"),
  loadMore: () => invoke("load_more"),
  open: (surface) => invoke("open", { surface }),
  keep: (surfaces) => invoke("keep", { surfaces }),
  act: (action) => invoke("act", { action }),
  browse: (post) => invoke("browse", { post }),
  portrait: (handle) => invoke<Portrait | null>("portrait", { handle }),
  export: (identifiers, format) => invoke("export", { identifiers, format }),
  exportThread: () => invoke("export_thread"),
  openLink: (address) => openUrl(address),
  image: (address, size) =>
    `${convertFileSrc("", "media")}?${new URLSearchParams({
      address,
      size: String(Math.ceil(size)),
      density: String(window.devicePixelRatio),
    })}`,
  video: (video, size) =>
    `${convertFileSrc("", "video")}?${new URLSearchParams([
      ...(video.variants.length > 0 ? video.variants : [video.source]).map((variant) => [
        "variant",
        variant,
      ]),
      ["size", String(Math.ceil(size))],
      ["density", String(window.devicePixelRatio)],
    ])}`,
  prefetchImages: (sources) => invoke("prefetch_images", { sources }),
  readArticle: (address) => invoke<Article>("read_article", { address }),
  exportArticle: (address) => invoke<string>("export_article", { address }),
  setTheme: (theme) => invoke("set_theme", { theme }),
  setAccent: (accent) => invoke("set_accent", { accent }),
  setFont: (font) => invoke("set_font", { font }),
  setCodeFont: (codeFont) => invoke("set_code_font", { codeFont }),
  fonts: () => invoke<FontCatalog>("fonts"),
  setTextSize: (textSize) => invoke("set_text_size", { textSize }),
  setDisabledPlugins: (disabledPlugins) => invoke("set_disabled_plugins", { disabledPlugins }),
  bridgeStatus: () => invoke<BridgeStatus | null>("bridge_status"),
  setBridgeEnabled: (isEnabled) => invoke("set_bridge_enabled", { isEnabled }),
  regenerateBridgeToken: () => invoke("regenerate_bridge_token"),
  setLayout: (layout) => invoke("set_layout", { layout }),
  rememberPosition: (surface, positions) => invoke("remember_position", { surface, positions }),
  acknowledgeRestore: (surface) => invoke("acknowledge_restore", { surface }),
  openDigest: () => invoke("open_digest"),
  closeDigest: () => invoke("close_digest"),
  setDigestRules: (rules) => invoke("set_digest_rules", { rules }),
  markDigestSeen: () => invoke("mark_digest_seen"),
  setFilters: (filters) => invoke("set_filters", { filters }),
  filterPreview: () => invoke<FilterPreview>("filter_preview"),
  setWords: (source, words) => invoke("set_words", { source, words }),
  setHidden: (identifier, isHidden) => invoke("set_hidden", { identifier, isHidden }),
  setMuted: (handle, isMuted) => invoke("set_muted", { handle, isMuted }),
  recordArticle: () => invoke("record_article"),
  filterHistory: (query) => invoke("filter_history", { query }),
  clearHistory: () => invoke("clear_history"),
  setHistoryPaused: (isPaused) => invoke("set_history_paused", { isPaused }),
  finishOnboarding: () => invoke("finish_onboarding"),
  setCollapsed: (post, isCollapsed) => invoke("set_collapsed", { post, isCollapsed }),
  setAssistant: (settings) => invoke("set_assistant", { settings }),
  consentAssistant: () => invoke("consent_assistant"),
  assistantKey: () => invoke<boolean>("assistant_key"),
  saveAssistantKey: (key) => invoke("save_assistant_key", { key }),
  deleteAssistantKey: () => invoke("delete_assistant_key"),
  runAssistant: (task, listener) =>
    invoke("run_assistant", { task, events: new Channel<AssistantEvent>(listener) }),
  translatePost: (post) => invoke("translate_post", { post }),
  cancelAssistant: () => invoke("cancel_assistant"),
  switchAccount: async (identifier) => {
    await invoke("switch_account", { identifier });
    resync();
  },
  addAccount: async () => {
    await invoke("add_account");
    resync();
  },
  signOutAccount: async (identifier) => {
    await invoke("sign_out_account", { identifier });
    resync();
  },
  closeApp: () => invoke("close_app"),
  painted: () => invoke("painted"),
};
