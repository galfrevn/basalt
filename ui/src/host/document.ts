import type { Theme } from "@basalt/sdk";

let appliedTokens: readonly string[] = [];

export function applyTheme(theme: Theme): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.dataset.theme = theme.appearance;
  for (const token of appliedTokens) root.style.removeProperty(`--${token}`);
  const tokens = Object.entries(theme.tokens ?? {});
  for (const [token, value] of tokens) root.style.setProperty(`--${token}`, value);
  appliedTokens = tokens.map(([token]) => token);
}

export function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}
