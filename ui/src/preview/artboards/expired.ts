import type { Artboard } from "../artboard";
import { home } from "./home";

export const expired: Artboard = {
  ...home,
  snapshot: { ...home.snapshot, session: "expired" },
};
