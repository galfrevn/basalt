import type { Notice } from "@basalt/sdk";
import { AnimatePresence, motion, useReducedMotion, type Transition } from "motion/react";
import { useEffect, useState, type ReactNode } from "react";
import { motionTokens } from "@/components/arc/lib/motion-tokens";
import { useCopied, useFailure, useHost, useJustHidden, useSnapshotValue } from "@/host/context";
import { classes } from "@/styles/classes";
import { iconSize, stroke } from "@/styles/icons";
import { Icon } from "@/components/icon";
import { glyph } from "@/styles/glyphs";

const shownFor = 4000;

export type ChipTone = "alert" | "done" | "quiet" | "bare" | "offer";

const tones: Record<ChipTone, string> = {
  alert: "h-toast gap-space-2 px-tab-inset bg-surface-raised text-sm shadow-alert",
  done: "h-control gap-snug px-tab-inset bg-inverse text-sm font-semibold text-inverse-foreground",
  quiet: "h-control gap-space-2 px-space-3 bg-surface-raised text-xs text-secondary shadow-ring",
  bare: "h-control gap-space-2 px-space-3 text-xs text-muted",
  offer: "h-control gap-space-2 px-tab-inset bg-surface-raised text-xs shadow-ring",
};

export function Chip({
  tone,
  className,
  isDecorative = false,
  children,
}: {
  tone: ChipTone;
  className?: string;
  isDecorative?: boolean;
  children: ReactNode;
}) {
  return (
    <span
      className={classes("inline-flex items-center rounded-pill", tones[tone], className)}
      aria-hidden={isDecorative || undefined}
    >
      {children}
    </span>
  );
}

export function Turning() {
  return (
    <svg
      className="motion-safe:animate-spin"
      width={iconSize.tiny}
      height={iconSize.tiny}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={stroke.spinner}
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="M21 12a9 9 0 1 1-6.2-8.6" />
    </svg>
  );
}

export function Loading({ label }: { label: string }) {
  return (
    <div className="grid max-w-reading place-items-center py-space-8" role="status">
      <Chip tone="bare">
        <Turning />
        {label}
      </Chip>
    </div>
  );
}

function Floater({ tone, children }: { tone: ChipTone; children: ReactNode }) {
  const reduced = useReducedMotion();
  const transition: Transition = reduced
    ? { duration: motionTokens.duration.instant }
    : { duration: motionTokens.duration.standard, ease: [...motionTokens.ease.enter] };
  return (
    <motion.div
      initial={reduced ? { opacity: 0 } : { opacity: 0, y: "50%" }}
      animate={{ opacity: 1, y: 0 }}
      exit={reduced ? { opacity: 0 } : { opacity: 0, y: "50%" }}
      transition={transition}
    >
      <Chip tone={tone} className="pointer-events-auto">
        {children}
      </Chip>
    </motion.div>
  );
}

export function Toast() {
  const host = useHost();
  const notice = useSnapshotValue((snapshot) => snapshot.notice);
  const failure = useFailure();
  const isCopied = useCopied();
  const justHidden = useJustHidden();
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
  useEffect(() => {
    if (failure === null) return;
    const timer = window.setTimeout(() => host.failure.set(null), shownFor);
    return () => window.clearTimeout(timer);
  }, [failure, host]);
  useEffect(() => {
    if (justHidden === null) return;
    const timer = window.setTimeout(() => host.justHidden.set(null), shownFor);
    return () => window.clearTimeout(timer);
  }, [justHidden, host]);
  const problems = [
    ...(failure === null ? [] : [{ key: "failure", text: failure }]),
    ...(shown === null ? [] : [{ key: `notice-${shown.identifier}`, text: shown.text }]),
  ];
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-notice-offset z-50 flex flex-col items-center gap-space-2 px-space-4">
      <div className="flex flex-col items-center gap-space-2 empty:hidden" role="alert">
        <AnimatePresence>
          {problems.map((problem) => (
            <Floater key={problem.key} tone="alert">
              <Icon
                glyph={glyph.alert}
                size={iconSize.action}
                strokeWidth={stroke.strong}
                aria-hidden="true"
              />
              {problem.text}
              <span className="text-secondary">Please try again.</span>
            </Floater>
          ))}
        </AnimatePresence>
      </div>
      <div
        className="flex flex-col items-center gap-space-2 empty:hidden"
        role="status"
        aria-live="polite"
      >
        <AnimatePresence>
          {isCopied && (
            <Floater key="copied" tone="done">
              <Icon
                glyph={glyph.check}
                size={iconSize.action}
                strokeWidth={stroke.mark}
                aria-hidden="true"
              />
              Copied
            </Floater>
          )}
          {justHidden !== null && (
            <Floater key={`hidden-${justHidden.revision}`} tone="offer">
              Post hidden
              <button
                type="button"
                className="cursor-pointer px-snug font-semibold text-accent"
                onClick={() => void host.filter.setHidden(justHidden.post, false)}
              >
                Undo
              </button>
            </Floater>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
