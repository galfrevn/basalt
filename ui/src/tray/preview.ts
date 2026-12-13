import { sampleSnapshot } from "@/preview/snapshot";
import type { Source } from "./source";

export const preview: Source = {
  snapshot: () => Promise.resolve(sampleSnapshot()),
  listen: () => Promise.resolve(() => {}),
  show: () => Promise.resolve(),
  pause: () => Promise.resolve(),
  resume: () => Promise.resolve(),
  quit: () => Promise.resolve(),
  dismiss: () => Promise.resolve(),
};
