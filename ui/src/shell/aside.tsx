import { PanelRight } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { lazy, Suspense } from "react";
import { EmptyState } from "@/components/arc/empty-state/empty-state";
import { motionTokens } from "@/components/arc/lib/motion-tokens";
import { iconSize, stroke } from "@/styles/icons";
import { useAssistant, useInspector } from "@/host/context";
import { Inspector } from "@/inspector/inspector";

const AssistantPanel = lazy(() =>
  import("@/assistant/panel").then((panel) => ({ default: panel.AssistantPanel })),
);

export function Aside({ isOpen }: { isOpen: boolean }) {
  const reduced = useReducedMotion();
  const isInspecting = useInspector();
  const isAssisting = useAssistant().phase !== "closed";
  const hidden = reduced ? { opacity: 0 } : { opacity: 0, x: 24 };
  return (
    <AnimatePresence initial={false}>
      {isOpen && (
        <motion.aside
          className="absolute inset-y-0 right-0 flex w-aside flex-col"
          id="context"
          aria-label="Context panel"
          initial={hidden}
          animate={{ opacity: 1, x: 0 }}
          exit={hidden}
          transition={
            reduced ? { duration: motionTokens.duration.instant } : motionTokens.spring.smooth
          }
        >
          <div className="h-titlebar shrink-0" data-tauri-drag-region />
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
                  <PanelRight
                    size={iconSize.large}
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
