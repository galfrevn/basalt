import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { openUrl } from "@tauri-apps/plugin-opener";
import type { Published, Snapshot, Update } from "@basalt/sdk";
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
  loadMore: () => invoke("load_more"),
  open: (surface) => invoke("open", { surface }),
  act: (action) => invoke("act", { action }),
  browse: (post) => invoke("browse", { post }),
  export: (identifiers, format) => invoke("export", { identifiers, format }),
  exportThread: () => invoke("export_thread"),
  openLink: (address) => openUrl(address),
  setTheme: (theme) => invoke("set_theme", { theme }),
  setAccent: (accent) => invoke("set_accent", { accent }),
  setFont: (font) => invoke("set_font", { font }),
  setTextSize: (textSize) => invoke("set_text_size", { textSize }),
  setDisabledPlugins: (disabledPlugins) => invoke("set_disabled_plugins", { disabledPlugins }),
  bridgeStatus: () => invoke<BridgeStatus | null>("bridge_status"),
  setBridgeEnabled: (isEnabled) => invoke("set_bridge_enabled", { isEnabled }),
  regenerateBridgeToken: () => invoke("regenerate_bridge_token"),
  setLayout: (layout) => invoke("set_layout", { layout }),
  rememberPosition: (surface, positions) => invoke("remember_position", { surface, positions }),
  acknowledgeRestore: (surface) => invoke("acknowledge_restore", { surface }),
  setWords: (source, words) => invoke("set_words", { source, words }),
  setHidden: (identifier, isHidden) => invoke("set_hidden", { identifier, isHidden }),
  setMuted: (handle, isMuted) => invoke("set_muted", { handle, isMuted }),
};
