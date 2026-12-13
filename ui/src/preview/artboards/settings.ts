import type { Artboard } from "../artboard";
import { home } from "./home";

export const settings: Artboard = {
  ...home,
  overlay: { kind: "settings", section: "appearance" },
};
