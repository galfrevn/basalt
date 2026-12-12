import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { openUrl } from "@tauri-apps/plugin-opener";
import type { Snapshot } from "@basalt/sdk";
import type { Transport } from "./transport";

export const tauri: Transport = {
  snapshot: () => invoke<Snapshot>("snapshot"),
  listen: (listener) => listen<Snapshot>("snapshot", (event) => listener(event.payload)),
  signIn: () => invoke("sign_in"),
  cancelSignIn: () => invoke("cancel_sign_in"),
  loadMore: () => invoke("load_more"),
  open: (surface) => invoke("open", { surface }),
  act: (action) => invoke("act", { action }),
  browse: (post) => invoke("browse", { post }),
  export: (identifiers, format) => invoke("export", { identifiers, format }),
  openLink: (address) => openUrl(address),
  setTheme: (theme) => invoke("set_theme", { theme }),
  setAccent: (accent) => invoke("set_accent", { accent }),
  setFont: (font) => invoke("set_font", { font }),
  setTextSize: (textSize) => invoke("set_text_size", { textSize }),
  setDisabledPlugins: (disabledPlugins) => invoke("set_disabled_plugins", { disabledPlugins }),
  setLayout: (layout) => invoke("set_layout", { layout }),
  setWords: (source, words) => invoke("set_words", { source, words }),
  setHidden: (identifier, isHidden) => invoke("set_hidden", { identifier, isHidden }),
  setMuted: (handle, isMuted) => invoke("set_muted", { handle, isMuted }),
};
