import { useEffect, useState, useSyncExternalStore } from "react";
import { useHost } from "@/host/context";
import { collectTargets, type HintTarget } from "./targets";

interface Viewport {
  readonly width: number;
  readonly height: number;
}

interface Layer {
  readonly targets: readonly HintTarget[];
  readonly pill: { readonly left: number; readonly top: number };
}

const pillHeight = 34;
const pillInset = 16;

function pillPlacement(panel: Element | null, viewport: Viewport) {
  const rectangle = panel?.getBoundingClientRect();
  if (rectangle === undefined)
    return { left: viewport.width / 2, top: viewport.height - pillInset - pillHeight };
  return {
    left: rectangle.left + rectangle.width / 2,
    top: rectangle.bottom - pillInset - pillHeight,
  };
}

function measure(): Layer {
  const viewport = { width: window.innerWidth, height: window.innerHeight };
  return {
    targets: collectTargets(document, viewport),
    pill: pillPlacement(document.querySelector("[data-panel]"), viewport),
  };
}

export function HintsOverlay() {
  const host = useHost();
  const hints = useSyncExternalStore(
    (notify) => {
      const subscription = host.hints.state.subscribe(notify);
      return () => subscription.dispose();
    },
    () => host.hints.state.value,
    () => host.hints.state.value,
  );
  const [layer, setLayer] = useState<Layer | null>(null);
  const { isActive, prefix } = hints;
  if (isActive && layer === null) setLayer(measure());
  if (!isActive && layer !== null) setLayer(null);

  useEffect(() => {
    if (!isActive) return;
    const dismiss = () => host.hints.dismiss();
    window.addEventListener("resize", dismiss);
    window.addEventListener("scroll", dismiss, true);
    return () => {
      window.removeEventListener("resize", dismiss);
      window.removeEventListener("scroll", dismiss, true);
    };
  }, [isActive, host]);

  useEffect(() => {
    if (layer === null || prefix === "") return;
    const chosen = layer.targets.find((target) => target.label === prefix);
    if (chosen !== undefined) {
      host.hints.dismiss();
      chosen.element.click();
      return;
    }
    if (!layer.targets.some((target) => target.label.startsWith(prefix))) host.hints.dismiss();
  }, [layer, prefix, host]);

  if (!isActive || layer === null) return null;
  const shown = layer.targets.filter((target) => target.label.startsWith(prefix));
  return (
    <div className="pointer-events-none fixed inset-0 z-70">
      {shown.map((target) => (
        <span
          key={target.label}
          className="absolute top-0 left-0 grid h-hint-label min-w-hint-label place-items-center rounded-media-badge bg-highlight px-hint-inset font-mono text-hint font-semibold text-highlight-foreground shadow-hint"
          style={{ transform: `translate(${target.left}px, ${target.top}px)` }}
          aria-hidden="true"
        >
          {target.label.toUpperCase()}
        </span>
      ))}
      <div
        className="absolute flex h-notice -translate-x-1/2 items-center gap-cozy rounded-pill bg-surface-raised px-space-3 text-xs whitespace-nowrap text-secondary shadow-pill"
        style={{ left: layer.pill.left, top: layer.pill.top }}
        role="status"
      >
        <span className="font-mono font-semibold text-highlight">
          {prefix === "" ? ";" : prefix.toUpperCase()}
        </span>
        Type the letters of what you want to press
        <kbd className="flex h-hint min-w-hint items-center justify-center rounded-media-badge px-key-inset font-mono text-hint text-secondary shadow-ring">
          Esc
        </kbd>
      </div>
    </div>
  );
}
