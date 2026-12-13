import type { Artboard } from "../artboard";
import { home } from "./home";

export const palette: Artboard = {
  ...home,
  overlay: { kind: "palette", query: "th" },
};
