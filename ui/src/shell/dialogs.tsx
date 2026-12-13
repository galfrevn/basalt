import { lazy, Suspense, useState, type ReactNode } from "react";
import { useComposing, useIsPaletteOpen, useMedia, usePanel } from "@/host/context";

const loadComposer = () => import("./composer");
const loadFiltered = () => import("./filtered");
const loadPalette = () => import("./palette");
const loadSettings = () => import("@/settings/dialog");
const loadShortcuts = () => import("./shortcuts");
const loadViewer = () => import("@/viewer/viewer");

export const dialogLoaders = [
  loadPalette,
  loadViewer,
  loadComposer,
  loadSettings,
  loadFiltered,
  loadShortcuts,
];

const Composer = lazy(() => loadComposer().then((dialog) => ({ default: dialog.Composer })));
const Filtered = lazy(() => loadFiltered().then((dialog) => ({ default: dialog.Filtered })));
const Palette = lazy(() => loadPalette().then((dialog) => ({ default: dialog.Palette })));
const Settings = lazy(() => loadSettings().then((dialog) => ({ default: dialog.Settings })));
const Shortcuts = lazy(() => loadShortcuts().then((dialog) => ({ default: dialog.Shortcuts })));
const MediaViewer = lazy(() => loadViewer().then((dialog) => ({ default: dialog.MediaViewer })));

export function OnceOpened({ isOpen, children }: { isOpen: boolean; children: ReactNode }) {
  const [hasOpened, setHasOpened] = useState(isOpen);
  if (isOpen && !hasOpened) setHasOpened(true);
  return hasOpened && <Suspense fallback={null}>{children}</Suspense>;
}

export function Dialogs() {
  const panel = usePanel();
  const composing = useComposing();
  const isPaletteOpen = useIsPaletteOpen();
  const media = useMedia();
  return (
    <>
      <OnceOpened isOpen={panel === "filtered"}>
        <Filtered />
      </OnceOpened>
      <OnceOpened isOpen={panel === "shortcuts"}>
        <Shortcuts />
      </OnceOpened>
      <OnceOpened isOpen={panel === "settings"}>
        <Settings />
      </OnceOpened>
      <OnceOpened isOpen={isPaletteOpen}>
        <Palette />
      </OnceOpened>
      <OnceOpened isOpen={composing !== null}>
        <Composer />
      </OnceOpened>
      <OnceOpened isOpen={media !== null}>
        <MediaViewer />
      </OnceOpened>
    </>
  );
}
