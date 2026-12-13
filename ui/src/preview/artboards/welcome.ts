import type { Artboard } from "../artboard";
import { snapshot } from "./base";

export const welcome: Artboard = {
  now: "2026-12-12T18:30:00Z",
  destination: "home",
  welcomeStep: 0,
  snapshot: {
    ...snapshot,
    preferences: { ...snapshot.preferences, isOnboarded: false },
  },
};
