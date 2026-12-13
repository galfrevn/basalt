import { useState, useSyncExternalStore } from "react";
import { useHost, useLayoutValue, useSnapshotValue } from "@/host/context";
import { Dialogs } from "./dialogs";
import { Expired } from "./expired";
import { Frame } from "./frame";
import { Hover } from "./hover";
import { Signin } from "./signin";
import { Starting } from "./starting";
import { TitleBar, TitleBarRegion } from "./titlebar";
import { Chip, Toast } from "./toast";

export function PendingKeys() {
  const { pendingKeys } = useHost();
  const pending = useSyncExternalStore(
    (notify) => {
      const subscription = pendingKeys.subscribe(notify);
      return () => subscription.dispose();
    },
    () => pendingKeys.value,
    () => pendingKeys.value,
  );
  return (
    <div className="pointer-events-none absolute right-space-6 bottom-space-6 z-50" role="status">
      {pending !== null && (
        <Chip tone="quiet">
          <kbd className="inline-flex h-key-cap min-w-key-cap items-center justify-center rounded-media-badge px-space-1 font-mono text-chip text-foreground shadow-ring">
            {pending.toUpperCase()}
          </kbd>
          Waiting for the next key
        </Chip>
      )}
    </div>
  );
}

export function Shell() {
  const session = useSnapshotValue((snapshot) => snapshot.session);
  const connection = useSnapshotValue((snapshot) => snapshot.connection);
  const width = useLayoutValue((layout) => layout.width);
  const density = useLayoutValue((layout) => layout.density);
  const isFocusMode = useLayoutValue((layout) => layout.isFocusMode);
  const [region, setRegion] = useState<HTMLDivElement | null>(null);
  return (
    <div
      className="relative flex h-full min-h-0 flex-col bg-background"
      data-tauri-drag-region
      data-width={width}
      data-density={density}
      data-connection={connection === "online" ? undefined : connection}
      data-focus={isFocusMode || undefined}
    >
      <TitleBarRegion region={region}>
        <TitleBar ref={setRegion} />
        {session === "signedIn" || session === "resuming" || session === "expired" ? (
          <main className="min-h-0 flex-1">
            <Frame />
          </main>
        ) : (
          <main className="mb-inset-gap flex min-h-0 flex-1 flex-col overflow-hidden rounded-panel border-t border-border bg-surface mx-inset-gap">
            {session === "starting" ? <Starting /> : session === "signedOut" ? <Signin /> : null}
          </main>
        )}
      </TitleBarRegion>
      <Dialogs />
      {session === "expired" && <Expired />}
      <Hover />
      <Toast />
      <PendingKeys />
    </div>
  );
}
