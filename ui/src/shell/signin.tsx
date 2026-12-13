import { motion, useReducedMotion } from "motion/react";
import { motionTokens } from "@/components/arc/lib/motion-tokens";
import { useHost } from "@/host/context";
import { TrafficLights } from "./titlebar";
import { Icon } from "@/components/icon";
import { glyph } from "@/styles/glyphs";

const hexagons = [
  { d: "M32 4 41 9.2v10.4L32 24.8l-9-5.2V9.2z", fill: "rgba(231,233,234,.9)" },
  { d: "M50 14.4 59 19.6V30l-9 5.2-9-5.2V19.6z", fill: "rgba(231,233,234,.55)" },
  { d: "M50 35.2 59 40.4v10.4L50 56l-9-5.2V40.4z", fill: "rgba(231,233,234,.35)" },
  { d: "M32 39.2 41 44.4v10.4L32 60l-9-5.2V44.4z", fill: "rgba(231,233,234,.7)" },
  { d: "M14 35.2 23 40.4v10.4L14 56l-9-5.2V40.4z", fill: "rgba(231,233,234,.25)" },
  { d: "M14 14.4 23 19.6V30l-9 5.2-9-5.2V19.6z", fill: "rgba(231,233,234,.45)" },
  { d: "M32 21.6 41 26.8v10.4L32 42.4l-9-5.2V26.8z", fill: "#1D9BF0" },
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
      {hexagons.map(({ d, fill }) => (
        <path d={d} fill={fill} key={d} />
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
      <TrafficLights />
      <motion.div
        className="flex w-full max-w-[648px] flex-1 flex-col justify-center gap-[28px] px-space-24"
        initial={reduced ? false : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={
          reduced
            ? { duration: 0 }
            : { duration: motionTokens.duration.considered, ease: [...motionTokens.ease.enter] }
        }
      >
        <Mark />
        <div className="flex flex-col gap-[14px]">
          <h1 className="m-0 text-[38px] leading-[42px] font-extrabold -tracking-[0.03em] text-foreground">
            Your timeline, without the noise.
          </h1>
          <p className="m-0 text-[16px] leading-[25px] text-secondary">
            A calm, fast reader for the people you follow. Slop is hidden before it reaches you.
          </p>
        </div>
        <button
          className="pressable inline-flex h-[44px] shrink-0 cursor-pointer items-center self-start rounded-pill bg-foreground px-[28px] text-[15px] font-semibold text-inverse-foreground transition-colors ease-standard motion-reduce:transition-none"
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
          <Icon
            glyph={glyph.lock}
            className="mt-[2px] shrink-0"
            size={14}
            strokeWidth={1.75}
            aria-hidden="true"
          />
          You sign in on the site itself, with your own session. Basalt never sees your password.
        </p>
      </motion.div>
      <div className="flex gap-[18px] px-space-24 pb-[28px] text-xs text-muted">
        <span>macOS 14 or later</span>
        <span>Open source · MIT</span>
        <span>No server, no API</span>
      </div>
    </div>
  );
}
