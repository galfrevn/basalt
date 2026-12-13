import foundation from "@/components/arc/foundation.css?inline";
import type { Snapshot } from "@basalt/sdk";
import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { applyFonts, applyPalette } from "@/host/document";
import { Popover } from "./popover";
import type { Source } from "./source";

document.documentElement.dataset.popover = "";
document.documentElement.dataset.textSize = "medium";

const foundationStyle = document.createElement("style");
foundationStyle.textContent = foundation;
document.head.prepend(foundationStyle);

function Tray({ source, first }: { source: Source; first: Snapshot }) {
  const [snapshot, setSnapshot] = useState(first);
  useEffect(() => {
    const stopping = source.listen(setSnapshot);
    return () => void stopping.then((stop) => stop());
  }, [source]);
  useEffect(() => {
    const dismissOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") void source.dismiss();
    };
    window.addEventListener("keydown", dismissOnEscape);
    return () => window.removeEventListener("keydown", dismissOnEscape);
  }, [source]);
  useEffect(() => {
    applyPalette(snapshot.preferences.theme);
    applyFonts(snapshot.preferences.font, snapshot.preferences.codeFont);
    document.documentElement.dataset.accent = snapshot.preferences.accent;
  }, [snapshot.preferences]);
  return <Popover snapshot={snapshot} source={source} />;
}

function start(source: Source) {
  void source.snapshot().then((first) => {
    const root = document.getElementById("root");
    if (!root) throw new Error("The popover root is missing");
    createRoot(root).render(<Tray source={source} first={first} />);
  });
}

if ("__TAURI_INTERNALS__" in window) {
  document.documentElement.dataset.native = "";
  void import("./source").then((module) => start(module.native));
} else void import("./preview").then((module) => start(module.preview));
