import { lazy, Suspense, useState, type ReactNode } from "react";
import { Kbd } from "@/components/arc/kbd/kbd";
import { Tooltip } from "@/components/arc/tooltip/tooltip";
import { shownSurface, type Surface } from "@basalt/sdk";
import { CoveredContext } from "@/components/feed/scroller";
import { Spinner } from "@/components/spinner";
import { FindBar } from "@/find/bar";
import { columnOf, splitOf, type Split as SplitView } from "@/host/arrangement";
import {
  useHost,
  useIsLinkShown,
  useLayoutValue,
  useRoute,
  useSnapshotValue,
} from "@/host/context";
import { classes } from "@/styles/classes";
import { iconSize, stroke } from "@/styles/icons";
import { Aside, useIsAsideOpen } from "./aside";
import { Deck } from "./deck";
import { ConnectionNotice } from "./offline";
import { Screens, ScreensProvider } from "./screens";
import { Sidebar } from "./sidebar";
import { Split } from "./split";
import { StartingView } from "./starting";
import { TitleBarActive } from "./titlebar";
import { Icon } from "@/components/icon";
import { glyph } from "@/styles/glyphs";

export function ContextToggle() {
  const host = useHost();
  const isOpen = useIsAsideOpen();
  const isFocusMode = useLayoutValue((layout) => layout.isFocusMode);
  const label = isOpen ? "Hide context panel" : "Show context panel";
  if (isFocusMode) return null;
  return (
    <Tooltip content={label} side="bottom">
      <button
        className="pressable grid size-title-action shrink-0 cursor-pointer place-items-center rounded-item text-muted transition-colors ease-standard hover:bg-control-hover hover:text-foreground motion-reduce:transition-none"
        type="button"
        aria-label={label}
        aria-expanded={isOpen}
        aria-controls="context"
        onClick={() => {
          if (host.inspector.isOpen) host.inspector.close();
          if (host.assistant.current.phase !== "closed") void host.assistant.close();
          if (host.snapshot.preferences.layout.isContextOpen || !isOpen)
            void host.layout.update({ isContextOpen: !isOpen });
        }}
      >
        <Icon
          glyph={glyph.panelRight}
          size={iconSize.small}
          strokeWidth={stroke.regular}
          aria-hidden="true"
        />
      </button>
    </Tooltip>
  );
}

function FocusHint({ isFocusMode }: { isFocusMode: boolean }) {
  const [wasFocusMode, setWasFocusMode] = useState(isFocusMode);
  const [hasFaded, setFaded] = useState(false);
  if (wasFocusMode !== isFocusMode) {
    setWasFocusMode(isFocusMode);
    setFaded(false);
  }
  return (
    <div role="status">
      {isFocusMode && !hasFaded && (
        <div className="focus-hint gap-space-2" onAnimationEnd={() => setFaded(true)}>
          Focus
          <span className="text-muted">·</span>
          <Kbd size="sm">Esc</Kbd>
          <span className="text-secondary">to leave</span>
        </div>
      )}
    </div>
  );
}

type Panes =
  | {
      readonly kind: "deck";
      readonly columns: readonly Surface[];
      readonly focused: number;
      readonly shown: Surface;
      readonly depth: number;
    }
  | { readonly kind: "split"; readonly split: SplitView }
  | { readonly kind: "single"; readonly shown: Surface | null; readonly depth: number };

function usePanes(): Panes {
  const route = useRoute();
  const arrangement = useLayoutValue((layout) => layout.arrangement);
  const columns = useLayoutValue((layout) => layout.columns);
  const shown = shownSurface(route);
  const depth = route.stack.length;
  const focused = arrangement === "columns" ? columnOf(route, columns) : -1;
  if (focused >= 0 && shown !== null) return { kind: "deck", columns, focused, shown, depth };
  const split = arrangement === "split" ? splitOf(route) : null;
  if (split !== null) return { kind: "split", split };
  return { kind: "single", shown, depth };
}

function Arranged({ panes }: { panes: Panes }) {
  switch (panes.kind) {
    case "deck":
      return (
        <Deck
          columns={panes.columns}
          focused={panes.focused}
          shown={panes.shown}
          depth={panes.depth}
        />
      );
    case "split":
      return <Split split={panes.split} />;
    case "single":
      return <Screens surface={panes.shown} depth={panes.depth} />;
  }
}

const LinkedScreen = lazy(() =>
  import("@/screens/linked").then((screen) => ({ default: screen.LinkedScreen })),
);

function Covered({ children }: { children: ReactNode }) {
  const isCovered = useIsLinkShown();
  return (
    <>
      <CoveredContext value={isCovered}>
        <TitleBarActive isActive={!isCovered}>
          <div
            className={classes("absolute inset-0", isCovered && "[content-visibility:hidden]")}
            inert={isCovered}
          >
            {children}
          </div>
        </TitleBarActive>
      </CoveredContext>
      {isCovered && (
        <Suspense
          fallback={
            <div className="flex justify-center pt-space-16">
              <Spinner className="animate-appear" label="Loading article" />
            </div>
          }
        >
          <LinkedScreen />
        </Suspense>
      )}
    </>
  );
}

export function Frame() {
  const isFocusMode = useLayoutValue((layout) => layout.isFocusMode);
  const isSidebarCollapsed = useLayoutValue((layout) => layout.isSidebarCollapsed);
  const session = useSnapshotValue((snapshot) => snapshot.session);
  const panes = usePanes();
  const isOnePanel = panes.kind === "single";
  return (
    <div
      className={classes(
        "relative flex h-full min-h-0 pr-inset-gap pb-inset-gap",
        isFocusMode && "pl-inset-gap",
        !isOnePanel && "gap-inset-gap",
      )}
    >
      <div
        className="focus-sidebar group/sidebar"
        inert={isFocusMode}
        data-collapsed={isSidebarCollapsed || undefined}
      >
        <Sidebar />
      </div>
      <div
        data-panel
        className={classes(
          "relative isolate flex min-w-0 flex-1 flex-col overflow-hidden rounded-panel",
          isOnePanel && "bg-surface shadow-ring",
        )}
      >
        <ConnectionNotice />
        <FindBar />
        <div className="relative isolate min-h-0 flex-1">
          {session === "starting" ? (
            <StartingView />
          ) : (
            <Covered>
              <ScreensProvider>
                <Arranged panes={panes} />
              </ScreensProvider>
            </Covered>
          )}
        </div>
        <FocusHint isFocusMode={isFocusMode} />
      </div>
      <Aside />
    </div>
  );
}
