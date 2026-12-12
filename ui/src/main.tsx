import foundation from "@/components/arc/foundation.css?inline";
import { plugins } from "@basalt/plugins";
import type { Session } from "@basalt/sdk";
import { createRoot } from "react-dom/client";
import { HostProvider } from "@/host/context";
import { createHost } from "@/host/host";
import { installIntent } from "@/host/intent";
import { installKeyboard } from "@/host/keyboard";
import { tauri } from "@/host/tauri";
import type { Transport } from "@/host/transport";
import { loadViewer } from "@/shell/dialogs";
import { loadPost, loadProfile } from "@/shell/screens";
import { Shell } from "@/shell/shell";

if (import.meta.env.DEV && !("__TAURI_INTERNALS__" in window)) {
  performance.mark("preview-start", { startTime: 0 });
}
const requested = new URLSearchParams(window.location.search).get("session");
if ("__TAURI_INTERNALS__" in window) document.documentElement.dataset.native = "";
const foundationStyle = document.createElement("style");
foundationStyle.textContent = foundation;
document.head.prepend(foundationStyle);
const session: Session =
  requested === "signedOut" ||
  requested === "starting" ||
  requested === "signingIn" ||
  requested === "resuming"
    ? requested
    : "signedIn";
function start(transport: Transport) {
  const host = createHost(transport, import.meta.env.DEV ? console.warn : undefined);
  installKeyboard(host);
  installIntent(host, { post: loadPost, profile: loadProfile, viewer: loadViewer });
  void host.start().then(() => {
    host.activate(plugins);
    void host.themes.apply(host.snapshot.preferences.theme);
  });
  const root = document.getElementById("root");
  if (!root) throw new Error("The application root is missing");
  createRoot(root).render(
    <HostProvider host={host}>
      <Shell />
    </HostProvider>,
  );
}

if ("__TAURI_INTERNALS__" in window) start(tauri);
else void import("@/host/preview").then((preview) => start(preview.createPreview(session)));
