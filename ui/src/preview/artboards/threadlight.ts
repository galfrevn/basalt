import type { Artboard } from "../artboard";
import { thread } from "./thread";

export const threadlight: Artboard = {
  ...thread,
  snapshot: {
    ...thread.snapshot,
    preferences: { ...thread.snapshot.preferences, theme: "light" },
  },
};
