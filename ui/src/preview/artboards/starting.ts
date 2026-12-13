import type { Artboard } from "../artboard";
import { snapshot } from "./base";

export const starting: Artboard = {
  now: "2026-12-12T18:30:00Z",
  destination: "home",
  snapshot: { ...snapshot, session: "starting" },
};
