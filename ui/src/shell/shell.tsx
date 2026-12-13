import { useState, useSyncExternalStore } from "react";
import { Alert } from "@/components/arc/alert/alert";
import { Kbd } from "@/components/arc/kbd/kbd";
import { useCopied, useFailure, useHost, useLayoutValue, useSnapshotValue } from "@/host/context";
import { Welcome } from "@/onboarding/welcome";
import { Dialogs } from "./dialogs";
import { Expired } from "./expired";
import { Frame } from "./frame";
import { Hover } from "./hover";
import { Signin } from "./signin";
import { Starting } from "./starting";
import { TitleBar, TitleBarRegion } from "./titlebar";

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
    <div className="pointer-events-none absolute bottom-space-6 right-space-6 z-50" role="status">
      {pending !== null && (
        <span className="flex items-center gap-space-2 rounded-pill border border-border bg-surface-raised px-space-3 py-space-2 text-secondary shadow-raised">
          <Kbd keys={pending} size="sm" />
          <span>Waiting for the next key</span>
        </span>
      )}
    </div>
  );
}

export function Shell() {
  const host = useHost();
  const session = useSnapshotValue((snapshot) => snapshot.session);
  const isOnboarded = useSnapshotValue((snapshot) => snapshot.preferences.isOnboarded);
  const connection = useSnapshotValue((snapshot) => snapshot.connection);
  const isReading = session === "signedIn" || session === "resuming" || session === "expired";
  const width = useLayoutValue((layout) => layout.width);
  const density = useLayoutValue((layout) => layout.density);
  const isFocusMode = useLayoutValue((layout) => layout.isFocusMode);
  const failure = useFailure();
  const isCopied = useCopied();
  const [message, setMessage] = useState(failure);
  const [region, setRegion] = useState<HTMLDivElement | null>(null);
  if (failure !== null && failure !== message) setMessage(failure);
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
        {!isReading ? (
          <main className="mb-inset-gap flex min-h-0 flex-1 flex-col overflow-hidden rounded-panel border-t border-border bg-surface mx-inset-gap">
            {session === "starting" ? <Starting /> : session === "signedOut" ? <Signin /> : null}
          </main>
        ) : isOnboarded ? (
          <main className="min-h-0 flex-1">
            <Frame />
          </main>
        ) : (
          <main className="mx-inset-gap mb-inset-gap flex min-h-0 flex-1 flex-col overflow-hidden rounded-panel bg-surface shadow-ring">
            <Welcome />
          </main>
        )}
      </TitleBarRegion>
      <div className="pointer-events-none absolute inset-x-0 bottom-space-6 z-60 mx-auto w-full max-w-column px-space-4 *:pointer-events-auto">
        <Alert
          className="border-border! bg-surface-raised! shadow-floating!"
          tone="danger"
          title={message ?? ""}
          open={failure !== null}
          onDismiss={() => host.failure.set(null)}
        >
          Please try again.
        </Alert>
      </div>
      <div
        className="pointer-events-none absolute inset-x-0 bottom-space-6 z-50 mx-auto flex w-full max-w-column justify-center"
        role="status"
        aria-live="polite"
      >
        {isCopied && (
          <span className="rounded-pill bg-surface-raised px-space-4 py-space-2 text-sm text-foreground shadow-floating">
            Copied
          </span>
        )}
      </div>
      <Dialogs />
      {session === "expired" && <Expired />}
      <Hover />
      <PendingKeys />
    </div>
  );
}
