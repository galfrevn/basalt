import { PanelRight } from "lucide-react";
import { motion } from "motion/react";
import { lazy, Suspense, useState, type ReactNode } from "react";
import { Tooltip } from "@/components/arc/tooltip/tooltip";
import { CoveredContext } from "@/components/feed/scroller";
import { Spinner } from "@/components/spinner";
import { useHost, useIsLinkShown, useLayoutValue } from "@/host/context";
import { classes } from "@/styles/classes";
import { iconSize, stroke } from "@/styles/icons";
import { Aside, useIsAsideOpen } from "./aside";
import { useGlide } from "./glide";
import { Hint } from "./row";
import { Screens } from "./screens";
import { Sidebar } from "./sidebar";
import { Toast } from "./toast";

function ContextToggle() {
  const host = useHost();
  const isOpen = useIsAsideOpen();
  const label = isOpen ? "Hide context panel" : "Show context panel";
  const shortcut = host.commands.list().find((command) => command.identifier === "layout.context")
    ?.keys[0];
  return (
    <div className="absolute top-0 right-space-3 z-30 flex h-titlebar items-center">
      <Tooltip content={<Hint label={label} shortcut={shortcut} />} side="bottom">
        <button
          className="grid size-control cursor-pointer place-items-center rounded-pill text-secondary transition-colors ease-standard hover:bg-control-hover hover:text-foreground motion-reduce:transition-none"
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
    </div>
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
          Focus · Esc to leave
        </div>
      )}
    </div>
  );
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
  const { region, offset } = useGlide();
  return (
    <div className="relative flex h-full min-h-0">
      <div
        className="focus-sidebar group/sidebar"
        inert={isFocusMode}
        data-collapsed={isSidebarCollapsed || undefined}
      >
        <Sidebar />
      </div>
      <motion.div
        className="relative isolate min-w-0 flex-1 bg-background"
        ref={region}
        style={{ x: offset }}
      >
        <Covered>
          <Screens />
        </Covered>
        <Toast />
        <FocusHint isFocusMode={isFocusMode} />
      </motion.div>
      <Aside />
      {!isFocusMode && <ContextToggle />}
    </div>
  );
}
