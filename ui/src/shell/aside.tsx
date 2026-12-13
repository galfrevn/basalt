import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { lazy, Suspense } from "react";
import { EmptyState } from "@/components/arc/empty-state/empty-state";
import { motionTokens } from "@/components/arc/lib/motion-tokens";
import { iconSize, stroke } from "@/styles/icons";
import { useInspector, useIsAssisting, useLayoutValue } from "@/host/context";
import { Inspector } from "@/inspector/inspector";
import { classes } from "@/styles/classes";
import { Icon } from "@/components/icon";
import { glyph } from "@/styles/glyphs";

const AssistantPanel = lazy(() =>
  import("@/assistant/panel").then((panel) => ({ default: panel.AssistantPanel })),
);

export function useIsAsideOpen(): boolean {
  const isContextOpen = useLayoutValue((layout) => layout.isContextOpen);
  const isFocusMode = useLayoutValue((layout) => layout.isFocusMode);
  const isInspecting = useInspector();
  const isAssisting = useIsAssisting();
  return ((isContextOpen || isInspecting) && !isFocusMode) || isAssisting;
}

export function Aside() {
  const isOpen = useIsAsideOpen();
  const reduced = useReducedMotion();
  const isInspecting = useInspector();
  const isAssisting = useIsAssisting();
  const hidden = reduced ? { opacity: 0 } : { x: "100%" };
  return (
    <AnimatePresence initial={false}>
      {isOpen && (
        <motion.aside
          className={classes(
            "absolute inset-y-0 right-inset-gap bottom-inset-gap z-10 flex flex-col overflow-hidden rounded-panel bg-background shadow-aside",
            isInspecting && !isAssisting ? "w-aside-wide" : "w-aside",
          )}
          id="context"
          aria-label="Context panel"
          initial={hidden}
          animate={reduced ? { opacity: 1 } : { x: 0 }}
          exit={hidden}
          transition={
            reduced ? { duration: motionTokens.duration.instant } : motionTokens.spring.smooth
          }
        >
          {isAssisting ? (
            <Suspense fallback={null}>
              <AssistantPanel />
            </Suspense>
          ) : isInspecting ? (
            <Inspector />
          ) : (
            <div
              className="grid flex-1 place-items-center px-space-6 pb-space-24"
              data-tauri-drag-region
            >
              <EmptyState
                icon={
                  <Icon
                    glyph={glyph.panelRight}
                    size={iconSize.rail}
                    strokeWidth={stroke.regular}
                    aria-hidden="true"
                  />
                }
                title="Nothing here yet"
                description="More about what you are reading will show up here."
              />
            </div>
          )}
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
