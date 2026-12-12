import { PanelRight } from "lucide-react";
import { motion } from "motion/react";
import { lazy, Suspense, useState, type ReactNode } from "react";
import { Tooltip } from "@/components/arc/tooltip/tooltip";
import { shownSurface } from "@basalt/sdk";
import { CoveredContext } from "@/components/feed/scroller";
import { Spinner } from "@/components/spinner";
import { columnOf, splitOf } from "@/host/arrangement";
import {
  useAssistant,
  useHost,
  useInspector,
  useIsLinkShown,
  useLayout,
  useRoute,
} from "@/host/context";
import { classes } from "@/styles/classes";
import { iconSize, stroke } from "@/styles/icons";
import { Aside } from "./aside";
import { Deck } from "./deck";
import { useGlide } from "./glide";
import { Hint } from "./row";
import { Screens, ScreensProvider } from "./screens";
import { Sidebar } from "./sidebar";
import { Split } from "./split";
import { Toast } from "./toast";

function ContextToggle({ isOpen }: { isOpen: boolean }) {
  const host = useHost();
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

function Arranged() {
  const route = useRoute();
  const { arrangement, columns } = useLayout();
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
  const { isContextOpen, isFocusMode } = useLayout();
  const isInspecting = useInspector();
  const isAssisting = useAssistant().phase !== "closed";
  const isAsideOpen = ((isContextOpen || isInspecting) && !isFocusMode) || isAssisting;
  const { region, offset } = useGlide();
  return (
    <div className="relative flex h-full min-h-0">
      <div className="focus-sidebar" inert={isFocusMode}>
        <Sidebar />
      </div>
      <motion.div
        className="relative min-w-0 flex-1 bg-background"
        ref={region}
        style={{ x: offset }}
      >
        <Covered>
          <ScreensProvider>
            <Arranged />
          </ScreensProvider>
        </Covered>
        <Toast />
        <FocusHint isFocusMode={isFocusMode} />
      </motion.div>
      {isAsideOpen && <div className="w-aside shrink-0" />}
      <Aside isOpen={isAsideOpen} />
      {!isFocusMode && <ContextToggle isOpen={isAsideOpen} />}
    </div>
  );
}
