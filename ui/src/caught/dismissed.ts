import type { EntryIdentifier } from "@basalt/sdk";
import { useSyncExternalStore } from "react";

const dismissed = new Set<EntryIdentifier>();
const listeners = new Set<() => void>();

export function dismissCaughtUp(entry: EntryIdentifier): void {
  dismissed.add(entry);
  for (const listener of listeners) listener();
}

export function useIsCaughtUpDismissed(entry: EntryIdentifier): boolean {
  return useSyncExternalStore(
    (notify) => {
      listeners.add(notify);
      return () => void listeners.delete(notify);
    },
    () => dismissed.has(entry),
    () => false,
  );
}
