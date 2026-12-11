import type { Disposable, EntryIdentifier, Listener, Panel, Snapshot } from "@basalt/sdk";
import { createContext, useContext, useSyncExternalStore, type ReactNode } from "react";

import type { ApplicationHost } from "./host";

const HostContext = createContext<ApplicationHost | null>(null);

export function HostProvider({ host, children }: { host: ApplicationHost; children: ReactNode }) {
  return <HostContext value={host}>{children}</HostContext>;
}

export function useHost(): ApplicationHost {
  const host = useContext(HostContext);
  if (!host) throw new Error("useHost needs a HostProvider above it");
  return host;
}

function useObserved<Value>(
  subscribe: (listener: Listener<Value>) => Disposable,
  read: () => Value,
): Value {
  return useSyncExternalStore(
    (notify) => {
      const subscription = subscribe(notify);
      return () => subscription.dispose();
    },
    read,
    read,
  );
}

export function useSnapshot(): Snapshot {
  const host = useHost();
  return useObserved(host.subscribe, () => host.snapshot);
}

export function useSelection(): EntryIdentifier | null {
  const host = useHost();
  return useObserved(host.selection.subscribe, () => host.selection.current);
}

export function usePanel(): Panel | null {
  const host = useHost();
  return useObserved(host.panels.subscribe, () => host.panels.open);
}

export function useFailure(): string | null {
  const { failure } = useHost();
  return useObserved(failure.subscribe, () => failure.value);
}
