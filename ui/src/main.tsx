import foundation from "@/components/arc/foundation.css?inline";
import { plugins } from "@basalt/plugins";
import type { Connection, Session } from "@basalt/sdk";
import type { ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { HostProvider } from "@/host/context";
import { createHost, type ApplicationHost } from "@/host/host";
import { installIntent } from "@/host/intent";
import { installKeyboard } from "@/host/keyboard";
import { tauri } from "@/host/tauri";
import type { Transport } from "@/host/transport";
import { Shell } from "@/shell/shell";

if (import.meta.env.DEV && !("__TAURI_INTERNALS__" in window)) {
  performance.mark("preview-start", { startTime: 0 });
}
const asked = new URLSearchParams(window.location.search);
const requested = asked.get("session");
if ("__TAURI_INTERNALS__" in window) document.documentElement.dataset.native = "";
const foundationStyle = document.createElement("style");
foundationStyle.textContent = foundation;
document.head.prepend(foundationStyle);
const session: Session =
  requested === "signedOut" ||
  requested === "starting" ||
  requested === "signingIn" ||
  requested === "resuming" ||
  requested === "expired"
    ? requested
    : "signedIn";
const requestedLength = Math.min(Math.max(Number(asked.get("posts")) || 0, 0), 2000);
const connection: Connection =
  asked.get("connection") === "offline"
    ? "offline"
    : asked.get("connection") === "reconnecting"
      ? "reconnecting"
      : "online";
function start(
  transport: Transport,
  ready?: (host: ApplicationHost) => void,
  view: ReactNode = <Shell />,
) {
  const host = createHost(transport, import.meta.env.DEV ? console.warn : undefined);
  installKeyboard(host);
  installIntent(host);
  void host.start().then(() => {
    host.activate(plugins);
    void host.themes.apply(host.snapshot.preferences.theme);
    ready?.(host);
    if (import.meta.env.DEV && import.meta.env.BASALT_PROFILE)
      void import("@/profile/run").then((profile) => profile.runProfile(host));
  });
  const root = document.getElementById("root");
  if (!root) throw new Error("The application root is missing");
  createRoot(root).render(<HostProvider host={host}>{view}</HostProvider>);
}

const requestedArtboard = asked.get("artboard");
if ("__TAURI_INTERNALS__" in window) start(tauri);
else if (import.meta.env.DEV && requestedArtboard !== null)
  void Promise.all([
    import("@/preview/artboard"),
    import("@/preview/artboards/registry"),
    import("@/preview/clock"),
    import("@/preview/piece"),
  ]).then(([board, registry, clock, piece]) => {
    const artboard = registry.artboards[requestedArtboard];
    if (!artboard) throw new Error(`No fixture is registered for "${requestedArtboard}"`);
    clock.freezeClock(artboard.now);
    const preview = board.createArtboardPreview(artboard);
    start(
      preview.transport,
      (host) => board.applyArtboard(host, artboard, preview),
      artboard.piece ? <piece.PieceView piece={artboard.piece} /> : undefined,
    );
  });
else
  void import("@/host/preview").then((preview) =>
    start(preview.createPreview(session, connection, undefined, requestedLength)),
  );
