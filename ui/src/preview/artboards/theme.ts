import type { Artboard } from "../artboard";

export function themed(artboard: Artboard, theme: string, accent: string): Artboard {
  const snapshot = artboard.snapshot;
  return {
    ...artboard,
    snapshot: { ...snapshot, preferences: { ...snapshot.preferences, theme, accent } },
  };
}
