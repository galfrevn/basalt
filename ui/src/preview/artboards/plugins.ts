import type { Artboard } from "../artboard";
import { home } from "./home";

export const plugins: Artboard = {
  ...home,
  overlay: { kind: "settings", section: "plugins" },
};
