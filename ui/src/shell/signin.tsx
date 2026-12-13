import { LockKeyhole } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { motionTokens } from "@/components/arc/lib/motion-tokens";
import { useHost } from "@/host/context";

const columns = [
  { points: "14,4 23,9.2 23,19.6 14,24.8 5,19.6 5,9.2", tone: "fill-foreground/90" },
  { points: "32,4 41,9.2 41,19.6 32,24.8 23,19.6 23,9.2", tone: "fill-foreground/55" },
  { points: "50,4 59,9.2 59,19.6 50,24.8 41,19.6 41,9.2", tone: "fill-foreground/35" },
  { points: "32,24.8 41,30 41,40.4 32,45.6 23,40.4 23,30", tone: "fill-foreground/70" },
  { points: "50,24.8 59,30 59,40.4 50,45.6 41,40.4 41,30", tone: "fill-foreground/25" },
  { points: "14,24.8 23,30 23,40.4 14,45.6 5,40.4 5,30", tone: "fill-foreground/45" },
  { points: "32,43.6 41,48.8 41,59.2 32,64.4 23,59.2 23,48.8", tone: "fill-accent" },
];

function Mark() {
  return (
    <svg
      width="64"
      height="64"
      viewBox="0 0 64 64"
      role="img"
      aria-label="Basalt"
      className="shrink-0"
    >
      {columns.map(({ points, tone }) => (
        <polygon className={tone} points={points} key={points} />
      ))}
    </svg>
  );
}

export function Signin() {
  const host = useHost();
  const reduced = useReducedMotion();
  return (
    <div
      className="relative flex min-h-0 flex-1 flex-col overflow-hidden bg-surface"
      data-tauri-drag-region
    >
      <div className="traffic-lights z-40" aria-hidden="true" />
      <motion.div
        className="flex flex-1 flex-col justify-center px-space-16 gap-space-8"
        style={{ maxWidth: 520 }}
        initial={reduced ? false : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={
          reduced
            ? { duration: 0 }
            : { duration: motionTokens.duration.considered, ease: [...motionTokens.ease.enter] }
        }
      >
        <Mark />
        <div className="flex flex-col gap-space-4">
          <h1 className="m-0 text-[38px] leading-[42px] font-extrabold -tracking-[0.03em] text-foreground">
            Your timeline, without the noise.
          </h1>
          <p className="m-0 text-base leading-[25px] text-secondary">
            A calm, fast reader for the people you follow. Slop is hidden before it reaches you.
          </p>
        </div>
        <button
          className="pressable inline-flex h-[44px] shrink-0 cursor-pointer items-center rounded-pill bg-foreground px-space-8 text-[15px] font-semibold text-surface transition-colors ease-standard motion-reduce:transition-none"
          type="button"
          aria-label="Sign in to your account"
          onClick={() =>
            void host.transport
              .signIn()
              .catch(() => host.failure.set("Sign in could not be started."))
          }
        >
          Sign in
        </button>
        <p className="m-0 flex items-start gap-space-2 text-[13px] leading-[19px] text-muted">
          <LockKeyhole
            className="mt-[2px] shrink-0"
            size={14}
            strokeWidth={1.75}
            aria-hidden="true"
          />
          You sign in on the site itself, with your own session. Basalt never sees your password.
        </p>
      </motion.div>
      <div className="px-space-16 pb-space-8 flex gap-[18px] text-xs text-muted">
        <span>macOS 14 or later</span>
        <span>Open source · MIT</span>
        <span>No server, no API</span>
      </div>
    </div>
  );
}
