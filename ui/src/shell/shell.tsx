import { useState, useSyncExternalStore } from "react";
import { Kbd } from "@/components/arc/kbd/kbd";
import { useHost, useLayoutValue, useSnapshotValue } from "@/host/context";
import { Welcome } from "@/onboarding/welcome";
import { Dialogs } from "./dialogs";
import { Expired } from "./expired";
import { Frame } from "./frame";
import { Hover } from "./hover";
import { HintsOverlay } from "@/hints/overlay";
import { Signin } from "./signin";
import { Site } from "./site";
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
          <Kbd keys={pending} size="sm" />
          Waiting for the next key
        </Chip>
      )}
    </div>
  );
}

export function Shell() {
  const session = useSnapshotValue((snapshot) => snapshot.session);
  const isOnboarded = useSnapshotValue((snapshot) => snapshot.preferences.isOnboarded);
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
        {session !== "signedOut" && <TitleBar ref={setRegion} />}
        {session === "signedOut" ? (
          <Signin />
        ) : (
          <main className="flex min-h-0 flex-1 flex-col">
            {session === "signingIn" ? <Site /> : isOnboarded ? <Frame /> : <Welcome />}
          </main>
        )}
      </TitleBarRegion>
      <Dialogs />
      {session === "expired" && <Expired />}
      <Hover />
      <HintsOverlay />
      <Toast />
      <PendingKeys />
    </div>
  );
}
