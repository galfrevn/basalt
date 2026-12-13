import type { Snapshot } from "@basalt/sdk";
import { sampleSnapshot } from "@/preview/snapshot";
import type { Source } from "./source";

const requestedArtboard = new URLSearchParams(window.location.search).get("artboard");

async function first(): Promise<Snapshot> {
  if (!import.meta.env.DEV || requestedArtboard === null) return sampleSnapshot();
  const [registry, clock] = await Promise.all([
    import("@/preview/artboards/registry"),
    import("@/preview/clock"),
  ]);
  const artboard = registry.artboards[requestedArtboard];
  if (!artboard) throw new Error(`No fixture is registered for "${requestedArtboard}"`);
  clock.freezeClock(artboard.now);
  return artboard.snapshot;
}

export const preview: Source = {
  snapshot: first,
  listen: () => Promise.resolve(() => {}),
  show: () => Promise.resolve(),
  pause: () => Promise.resolve(),
  resume: () => Promise.resolve(),
  quit: () => Promise.resolve(),
  dismiss: () => Promise.resolve(),
};
