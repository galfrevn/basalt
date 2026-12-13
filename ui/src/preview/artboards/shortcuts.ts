import type { Artboard } from "../artboard";
import { home } from "./home";

export const shortcuts: Artboard = {
  ...home,
  overlay: { kind: "panel", panel: "shortcuts" },
};
