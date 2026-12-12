import type { Notice } from "@basalt/sdk";
import { AnimatePresence, motion, useReducedMotion, type Transition } from "motion/react";
import { useEffect, useState } from "react";
import { motionTokens } from "@/components/arc/lib/motion-tokens";
import { useSnapshotValue } from "@/host/context";

const shownFor = 4000;

export function Toast() {
  const notice = useSnapshotValue((snapshot) => snapshot.notice);
  const reduced = useReducedMotion();
  const [shown, setShown] = useState<Notice | null>(null);
  const [seen, setSeen] = useState(notice?.identifier ?? null);
  if (notice !== null && notice.identifier !== seen) {
    setSeen(notice.identifier);
    setShown(notice);
  }
  useEffect(() => {
    if (shown === null) return;
    const timer = window.setTimeout(() => setShown(null), shownFor);
    return () => window.clearTimeout(timer);
  }, [shown]);
  const transition: Transition = reduced
    ? { duration: motionTokens.duration.instant }
    : { duration: motionTokens.duration.standard, ease: [...motionTokens.ease.enter] };
  return (
    <div
      className="pointer-events-none absolute inset-x-0 bottom-notice-offset z-40 flex justify-center px-space-4"
      role="status"
      aria-live="polite"
    >
      <AnimatePresence>
        {shown && (
          <motion.div
            key={shown.identifier}
            className="rounded-pill border border-border bg-surface-raised px-space-4 py-space-2 text-sm text-foreground shadow-floating"
            initial={reduced ? { opacity: 0 } : { opacity: 0, y: "50%" }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, y: "50%" }}
            transition={transition}
          >
            {shown.text}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
