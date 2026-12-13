import type { Theme } from "@basalt/sdk";
import { fontFamily } from "@/styles/fonts";

let appliedTokens: readonly string[] = [];
const palettes = new Set(["light", "dark", "dim", "midnight", "paper", "slate"]);

export function applyTheme(theme: Theme): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.dataset.theme = palettes.has(theme.identifier) ? theme.identifier : theme.appearance;
  for (const token of appliedTokens) root.style.removeProperty(`--${token}`);
  const tokens = Object.entries(theme.tokens ?? {});
  for (const [token, value] of tokens) root.style.setProperty(`--${token}`, value);
  appliedTokens = tokens.map(([token]) => token);
}

export function applyPalette(identifier: string): void {
  if (typeof document === "undefined") return;
  document.documentElement.dataset.theme = palettes.has(identifier) ? identifier : "dark";
}

export function applyFonts(font: string, codeFont: string): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.style.setProperty("--font-body", fontFamily(font, "body"));
  root.style.setProperty("--font-code", fontFamily(codeFont, "code"));
}

export function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

export function tokenDuration(name: string, fallback: number): number {
  if (typeof document === "undefined") return fallback;
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  const amount = Number.parseFloat(value) * (value.endsWith("ms") ? 1 : 1000);
  return Number.isFinite(amount) ? amount : fallback;
}
