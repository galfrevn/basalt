import { Channel, convertFileSrc, invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { openUrl } from "@tauri-apps/plugin-opener";
import type { Article, AssistantEvent, FontCatalog, Portrait, Snapshot } from "@basalt/sdk";
import type { BridgeStatus, Transport } from "./transport";

export const tauri: Transport = {
  snapshot: () => invoke<Snapshot>("snapshot"),
  listen: (listener) => listen<Snapshot>("snapshot", (event) => listener(event.payload)),
  signIn: () => invoke("sign_in"),
  cancelSignIn: () => invoke("cancel_sign_in"),
  loadMore: () => invoke("load_more"),
  open: (surface) => invoke("open", { surface }),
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
  setWords: (source, words) => invoke("set_words", { source, words }),
  setHidden: (identifier, isHidden) => invoke("set_hidden", { identifier, isHidden }),
  setMuted: (handle, isMuted) => invoke("set_muted", { handle, isMuted }),
  setCollapsed: (post, isCollapsed) => invoke("set_collapsed", { post, isCollapsed }),
  setAssistant: (settings) => invoke("set_assistant", { settings }),
  consentAssistant: () => invoke("consent_assistant"),
  assistantKey: () => invoke<boolean>("assistant_key"),
  saveAssistantKey: (key) => invoke("save_assistant_key", { key }),
  deleteAssistantKey: () => invoke("delete_assistant_key"),
  runAssistant: (task, listener) =>
    invoke("run_assistant", { task, events: new Channel<AssistantEvent>(listener) }),
  cancelAssistant: () => invoke("cancel_assistant"),
  painted: () => invoke("painted"),
};
