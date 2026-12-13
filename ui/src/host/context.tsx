import type {
  Disposable,
  EntryIdentifier,
  Feed,
  Layout,
  Panel,
  PostIdentifier,
  Profile,
  Route,
  Snapshot,
  Summarizer,
  Surface,
} from "@basalt/sdk";
import { feedOf, isSameSurface } from "@basalt/sdk";
import {
  createContext,
  useCallback,
  useContext,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";

import type { FindView } from "@/find/state";
import type { AssistantView } from "./assistant";
import type { ApplicationHost, JustHidden } from "./host";
import type { Hovercard } from "./hover";
import type { LinkedArticle } from "./linked";
import type { Unseen } from "./notice";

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
  subscribe: (listener: () => void) => Disposable,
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

export function useSnapshotValue<Value>(select: (snapshot: Snapshot) => Value): Value {
  const host = useHost();
  return useObserved(host.subscribe, () => select(host.snapshot));
}

export function useFeed(): Feed {
  const host = useHost();
  return useObserved(host.subscribe, () => host.snapshot.feed);
}

export function useSurfaceFeed(surface: Surface): Feed | null {
  const host = useHost();
  const shown = useObserved(host.subscribe, () => feedOf(host.snapshot, surface));
  const [kept, setKept] = useState<{ surface: Surface; feed: Feed } | null>(null);
  if (shown !== null && (kept?.feed !== shown || !isSameSurface(kept.surface, surface)))
    setKept({ surface, feed: shown });
  if (shown !== null) return shown;
  return kept !== null && isSameSurface(kept.surface, surface) ? kept.feed : null;
}

export function useLayout(): Layout {
  const host = useHost();
  return useObserved(host.subscribe, () => host.snapshot.preferences.layout);
}

export function useLayoutValue<Value>(select: (layout: Layout) => Value): Value {
  const host = useHost();
  return useObserved(host.subscribe, () => select(host.snapshot.preferences.layout));
}

export function useProfile(handle: string): Profile | null {
  const host = useHost();
  return useObserved(host.subscribe, () => {
    const header = host.snapshot.header;
    return header?.kind === "profile" && header.handle.toLowerCase() === handle.toLowerCase()
      ? header
      : null;
  });
}

export function useRoute(): Route {
  const host = useHost();
  return useObserved(host.navigation.subscribe, () => host.navigation.current);
}

export function useRouteValue<Value>(select: (route: Route) => Value): Value {
  const host = useHost();
  return useObserved(host.navigation.subscribe, () => select(host.navigation.current));
}

export function useSelection(surface: Surface): EntryIdentifier | null {
  const host = useHost();
  return useObserved(host.selection.subscribe, () => host.selection.forSurface(surface));
}

export function useIsExpanded(entry: EntryIdentifier): boolean {
  const { expanded } = useHost();
  return useObserved(expanded.subscribe, () => expanded.value.has(entry));
}

export function useReveal(entry: EntryIdentifier): [boolean, () => void] {
  const { revealed } = useHost();
  const isRevealed = useObserved(revealed.subscribe, () => revealed.value.has(entry));
  return [
    isRevealed,
    useCallback(() => {
      revealed.set(new Set(revealed.value).add(entry));
    }, [revealed, entry]),
  ];
}

export function usePane(): PostIdentifier | null {
  const { pane } = useHost();
  return useObserved(pane.subscribe, () => pane.value);
}

export function useCurrentSelection(): EntryIdentifier | null {
  const host = useHost();
  return useObserved(host.selection.subscribe, () => host.selection.current);
}

export function useSummarizer(): Summarizer | null {
  const { digest } = useHost();
  return useObserved(digest.subscribe, () => digest.summarizer);
}

export function useUnseen(): Unseen {
  const host = useHost();
  return useObserved(host.notice.subscribe, () => host.notice.current);
}

export function useLatest(): number {
  const host = useHost();
  return useObserved(host.feed.subscribe, () => host.feed.request);
}

export function usePanel(): Panel | null {
  const host = useHost();
  return useObserved(host.panels.subscribe, () => host.panels.open);
}

export function useIsPaletteOpen(): boolean {
  const { palette } = useHost();
  return useObserved(palette.subscribe, () => palette.isOpen);
}

export function useMedia(): ApplicationHost["media"]["current"] {
  const { media } = useHost();
  return useObserved(media.subscribe, () => media.current);
}

export function useComposing(): PostIdentifier | null {
  const { actions } = useHost();
  return useObserved(actions.subscribe, () => actions.composing);
}

export function useFailure(): string | null {
  const { failure } = useHost();
  return useObserved(failure.subscribe, () => failure.value);
}

export function useCopied(): boolean {
  const { copied } = useHost();
  return useObserved(copied.subscribe, () => copied.value);
}

export function useJustHidden(): JustHidden | null {
  const { justHidden } = useHost();
  return useObserved(justHidden.subscribe, () => justHidden.value);
}

export function useReader(): boolean {
  const { reader } = useHost();
  return useObserved(reader.subscribe, () => reader.isOpen);
}

export function useInspector(): boolean {
  const { inspector } = useHost();
  return useObserved(inspector.subscribe, () => inspector.isOpen);
}

export function useLinked(): LinkedArticle | null {
  const { links } = useHost();
  return useObserved(links.subscribe, () => links.current);
}

export function useIsLinkShown(): boolean {
  const { links } = useHost();
  return useObserved(links.subscribe, () => links.current !== null);
}

export function useAssistant(): AssistantView {
  const { assistant } = useHost();
  return useObserved(assistant.subscribe, () => assistant.current);
}

export function useIsAssisting(): boolean {
  const { assistant } = useHost();
  return useObserved(assistant.subscribe, () => assistant.current.phase !== "closed");
}

export function useFind(): FindView {
  const { find } = useHost();
  return useObserved(find.subscribe, () => find.current);
}

export function useHovercard(): Hovercard | null {
  const { hover } = useHost();
  return useObserved(hover.subscribe, () => hover.current);
}

export function useIsHoverArmed(): boolean {
  const { hover } = useHost();
  return useObserved(hover.subscribeArmed, () => hover.isArmed);
}
