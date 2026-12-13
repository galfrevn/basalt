import { PanelRight } from "lucide-react";
import { lazy, Suspense, useState, type ReactNode } from "react";
import { Tooltip } from "@/components/arc/tooltip/tooltip";
import { shownSurface } from "@basalt/sdk";
import { CoveredContext } from "@/components/feed/scroller";
import { Spinner } from "@/components/spinner";
import { columnOf, splitOf } from "@/host/arrangement";
import { useHost, useIsLinkShown, useLayoutValue, useRoute } from "@/host/context";
import { classes } from "@/styles/classes";
import { iconSize, stroke } from "@/styles/icons";
import { Aside, useIsAsideOpen } from "./aside";
import { Deck } from "./deck";
import { ConnectionNotice } from "./offline";
import { Screens, ScreensProvider } from "./screens";
import { Sidebar } from "./sidebar";
import { Split } from "./split";
import { Toast } from "./toast";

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
        <PanelRight size={iconSize.small} strokeWidth={stroke.regular} aria-hidden="true" />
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
        <div className="focus-hint" onAnimationEnd={() => setFaded(true)}>
          <span className="flex items-center gap-space-2">
            Focus
            <span className="text-muted">·</span>
            <kbd className="flex h-hint items-center rounded-media-badge px-space-1 font-mono text-key text-muted shadow-ring">
              Esc
            </kbd>
            <span className="text-secondary">to leave</span>
          </span>
        </div>
      )}
    </div>
  );
}

function Arranged() {
  const route = useRoute();
  const arrangement = useLayoutValue((layout) => layout.arrangement);
  const columns = useLayoutValue((layout) => layout.columns);
  const shown = shownSurface(route);
  const focused = arrangement === "columns" ? columnOf(route, columns) : -1;
  if (focused >= 0 && shown !== null)
    return <Deck columns={columns} focused={focused} shown={shown} depth={route.stack.length} />;
  const split = arrangement === "split" ? splitOf(route) : null;
  if (split !== null) return <Split split={split} />;
  return <Screens surface={shown} depth={route.stack.length} />;
}

const LinkedScreen = lazy(() =>
  import("@/screens/linked").then((screen) => ({ default: screen.LinkedScreen })),
);

function Covered({ children }: { children: ReactNode }) {
  const isCovered = useIsLinkShown();
  return (
    <>
      <CoveredContext value={isCovered}>
        <div
          className={classes("absolute inset-0", isCovered && "[content-visibility:hidden]")}
          inert={isCovered}
        >
          {children}
        </div>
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
  return (
    <div
      className={classes(
        "relative flex h-full min-h-0 pr-inset-gap pb-inset-gap",
        isFocusMode && "pl-inset-gap",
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
        className={classes(
          "relative isolate flex min-w-0 flex-1 flex-col overflow-hidden rounded-panel bg-surface shadow-ring",
          !isFocusMode && "border-t border-border",
        )}
      >
        <ConnectionNotice />
        <div className="relative isolate min-h-0 flex-1">
          <Covered>
            <ScreensProvider>
              <Arranged />
            </ScreensProvider>
          </Covered>
        </div>
        <Toast />
        <FocusHint isFocusMode={isFocusMode} />
      </div>
      <Aside />
    </div>
  );
}
