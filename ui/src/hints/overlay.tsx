import { useCallback, useEffect, useSyncExternalStore, useState } from "react";
import { useHost } from "@/host/context";

const HOME_ROW = ["a", "s", "d", "f", "g"] as const;
const ACTION_ORDER = ["reply", "repost", "like", "bookmark"] as const;

interface LabeledTarget {
  label: string;
  element: HTMLElement;
}

function pairLabel(row: number, action: number): string {
  const rowChar = HOME_ROW[row % HOME_ROW.length];
  const actionChar = HOME_ROW[action % HOME_ROW.length];
  if (rowChar === undefined || actionChar === undefined) return "zz";
  return rowChar + actionChar;
}

function findTargets(): LabeledTarget[] {
  const result: LabeledTarget[] = [];
  const articles = document.querySelectorAll<HTMLElement>("article");
  let row = 0;
  for (const article of articles) {
    const buttons = article.querySelectorAll<HTMLElement>(
      "button:not([aria-label='More actions'])",
    );
    const actions: HTMLElement[] = [];
    for (const button of buttons) {
      const label = button.getAttribute("aria-label");
      if (label && ACTION_ORDER.some((action) => label.toLowerCase().includes(action))) {
        actions.push(button);
      }
    }
    for (let actionIndex = 0; actionIndex < actions.length; actionIndex++) {
      const button = actions[actionIndex];
      if (button) result.push({ label: pairLabel(row, actionIndex), element: button });
    }
    const links = article.querySelectorAll<HTMLElement>("a");
    for (const link of links) {
      const href = link.getAttribute("href");
      if (href && !href.startsWith("/")) {
        const character = HOME_ROW[row % HOME_ROW.length];
        if (character) result.push({ label: character + "j", element: link });
      }
    }
    row++;
  }
  return result;
}

function rectOf(element: HTMLElement): { left: number; top: number } {
  const rect = element.getBoundingClientRect();
  return { left: Math.max(0, rect.left), top: Math.max(0, rect.top - 4) };
}

function HintLabel({ target, prefix }: { target: LabeledTarget; prefix: string }) {
  const element = target.element;
  const [rect, setRect] = useState(() => rectOf(element));

  useEffect(() => {
    const update = () => setRect(rectOf(element));
    const observer = new ResizeObserver(update);
    observer.observe(element);
    window.addEventListener("scroll", update, { passive: true });
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", update);
    };
  }, [element]);

  const isMatched = prefix.length > 0 && target.label.startsWith(prefix.toLowerCase());
  const labelColor = isMatched ? "#0F1419" : "#8B9096";
  const labelBackground = isMatched ? "#FFD400" : "rgba(255,212,0,0.4)";

  return (
    <div
      style={{
        position: "fixed",
        left: rect.left,
        top: rect.top,
        zIndex: 100,
        pointerEvents: "none",
        display: "inline-flex",
        minWidth: 16,
        height: 16,
        padding: "0 3px",
        boxSizing: "border-box",
        alignItems: "center",
        justifyContent: "center",
        borderRadius: 4,
        background: labelBackground,
        color: labelColor,
        fontFamily: "'JetBrains Mono', monospace",
        fontSize: 10,
        fontWeight: 600,
        boxShadow: "0 2px 6px rgba(0,0,0,.6)",
      }}
    >
      {target.label}
    </div>
  );
}

export function HintsOverlay() {
  const host = useHost();
  const state = useSyncExternalStore(
    (notify) => {
      const subscription = host.hints.state.subscribe(notify);
      return () => subscription.dispose();
    },
    () => host.hints.state.value,
    () => host.hints.state.value,
  );

  const [, setScrollTick] = useState(0);
  const invalidateTargets = useCallback(() => setScrollTick((previous) => previous + 1), []);

  useEffect(() => {
    if (!state.isActive) return;
    let timer: ReturnType<typeof setTimeout>;
    const onScroll = () => {
      clearTimeout(timer);
      timer = setTimeout(invalidateTargets, 80);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      clearTimeout(timer);
    };
  }, [state.isActive, invalidateTargets]);

  useEffect(() => {
    if (!state.isActive) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        host.hints.dismiss();
        return;
      }
      if (event.key === "Backspace") {
        event.preventDefault();
        host.hints.state.set({
          isActive: true,
          prefix: state.prefix.slice(0, -1),
        });
        return;
      }
      const character = event.key.toLowerCase();
      if (character.length !== 1 || !/^[a-z]$/.test(character)) return;
      event.preventDefault();
      const next = state.prefix + character;
      const current = findTargets();
      const matched = current.find((candidate) => candidate.label === next);
      if (matched) {
        host.hints.dismiss();
        matched.element.click();
        return;
      }
      if (current.some((candidate) => candidate.label.startsWith(next))) {
        host.hints.state.set({ isActive: true, prefix: next });
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [state.isActive, state.prefix, host]);

  if (!state.isActive) return null;

  const targets = findTargets();

  return (
    <>
      {targets.map((target, index) => (
        <HintLabel key={index} target={target} prefix={state.prefix} />
      ))}
      <div
        role="status"
        className="fixed bottom-4 left-1/2 z-50 flex h-[34px] -translate-x-1/2 items-center gap-[10px] rounded-pill bg-surface-raised px-3 text-xs text-muted whitespace-nowrap"
        style={{
          boxShadow: "inset 0 0 0 1px var(--border), 0 8px 24px rgba(0,0,0,.6)",
        }}
      >
        <span className="font-mono font-semibold text-[#FFD400]">{state.prefix || "S"}</span>
        Type the letters of what you want to press
        <kbd
          className="inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-[4px] px-[5px] font-mono text-[10px] text-muted"
          style={{ boxShadow: "inset 0 0 0 1px var(--border)" }}
        >
          Esc
        </kbd>
      </div>
    </>
  );
}
