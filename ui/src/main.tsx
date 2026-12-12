import foundation from "@/components/arc/foundation.css?inline";
import { plugins } from "@basalt/plugins";
import type { Session } from "@basalt/sdk";
import { createRoot } from "react-dom/client";
import { HostProvider } from "@/host/context";
import { createHost } from "@/host/host";
import { installKeyboard } from "@/host/keyboard";
import { createPreview } from "@/host/preview";
import { tauri } from "@/host/tauri";
import { Shell } from "@/shell/shell";
import { MediaViewer } from "@/viewer/viewer";

if (import.meta.env.DEV && !("__TAURI_INTERNALS__" in window)) {
  performance.mark("preview-start", { startTime: 0 });
}
const requested = new URLSearchParams(window.location.search).get("session");
if ("__TAURI_INTERNALS__" in window) document.documentElement.dataset.native = "";
const foundationStyle = document.createElement("style");
foundationStyle.textContent = foundation;
document.head.prepend(foundationStyle);
const session: Session =
  requested === "signedOut" || requested === "starting" || requested === "signingIn"
    ? requested
    : "signedIn";
const host = createHost(
  "__TAURI_INTERNALS__" in window ? tauri : createPreview(session),
  import.meta.env.DEV ? console.warn : undefined,
);
host.activate(plugins);
installKeyboard(host);
const first = host.subscribe((snapshot) => {
  first.dispose();
  void host.themes.apply(snapshot.preferences.theme);
});
void host.start();
const root = document.getElementById("root");
if (!root) throw new Error("The application root is missing");
createRoot(root).render(
  <HostProvider host={host}>
    <Shell />
    <MediaViewer />
  </HostProvider>,
);
