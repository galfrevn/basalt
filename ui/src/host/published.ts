import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import type { Published, Snapshot, Update } from "@basalt/sdk";
import { applyUpdate } from "./update";

export interface Live {
  snapshot(): Promise<Snapshot>;
  listen(listener: (snapshot: Snapshot) => void): Promise<() => void>;
}

let published: Published | null = null;
let early: Update[] = [];
let resyncing: Promise<void> | null = null;
const listeners = new Set<(snapshot: Snapshot) => void>();

function notify(snapshot: Snapshot) {
  listeners.forEach((listener) => listener(snapshot));
}

function catchUp(current: Published, updates: readonly Update[]): Published | null {
  let caughtUp = current;
  for (const update of updates) {
    const applied = applyUpdate(caughtUp, update);
    if (applied === "gap") return null;
    if (applied !== "stale") caughtUp = applied;
  }
  return caughtUp;
}

async function fetchPublished(): Promise<Published> {
  for (;;) {
    const fetched = await invoke<Published>("snapshot");
    const base = published !== null && published.revision >= fetched.revision ? published : fetched;
    const caughtUp = catchUp(base, early);
    if (caughtUp !== null) {
      early = [];
      published = caughtUp;
      return caughtUp;
    }
  }
}

export function resync() {
  resyncing ??= fetchPublished()
    .then((fetched) => notify(fetched.snapshot))
    .catch(() => undefined)
    .finally(() => {
      resyncing = null;
    });
}

function receive(update: Update) {
  if (published === null || resyncing !== null) {
    early.push(update);
    return;
  }
  const applied = applyUpdate(published, update);
  if (applied === "stale") return;
  if (applied === "gap") {
    early.push(update);
    resync();
    return;
  }
  published = applied;
  notify(applied.snapshot);
}

export const live: Live = {
  snapshot: async () => (await fetchPublished()).snapshot,
  listen: async (listener) => {
    listeners.add(listener);
    const unlisten = await listen<Update>("update", (event) => receive(event.payload));
    return () => {
      listeners.delete(listener);
      unlisten();
    };
  },
};
