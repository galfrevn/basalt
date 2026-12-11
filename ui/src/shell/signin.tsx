import { motion, useReducedMotion } from "motion/react";
import { Button } from "@/components/arc/button/button";
import { motionTokens } from "@/components/arc/lib/motion-tokens";
import { useHost } from "@/host/context";

const columns = [
  { points: "431,288 504,330 504,414 431,456 358,414 358,330", tone: "fill-foreground/55" },
  { points: "593,288 666,330 666,414 593,456 520,414 520,330", tone: "fill-foreground/35" },
  { points: "350,428 423,470 423,554 350,596 277,554 277,470", tone: "fill-foreground/70" },
  { points: "512,428 585,470 585,554 512,596 439,554 439,470", tone: "fill-foreground" },
  { points: "674,428 747,470 747,554 674,596 601,554 601,470", tone: "fill-foreground/45" },
  { points: "431,568 504,610 504,694 431,736 358,694 358,610", tone: "fill-foreground/60" },
  { points: "593,568 666,610 666,694 593,736 520,694 520,610", tone: "fill-accent" },
];

function Mark() {
  return (
    <svg className="size-mark" viewBox="262 262 500 500" aria-hidden="true">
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
    <div className="grid flex-1 place-items-center px-space-12 py-space-16" data-tauri-drag-region>
      <motion.div
        className="flex w-full max-w-primary-action flex-col"
        initial={reduced ? false : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={
          reduced
            ? { duration: 0 }
            : { duration: motionTokens.duration.considered, ease: [...motionTokens.ease.enter] }
        }
      >
        <Mark />
        <h1 className="mt-space-12 text-4xl font-extrabold tracking-display text-foreground">
          Your timeline, without the noise.
        </h1>
        <p className="mt-space-4 text-lg text-pretty text-secondary">
          A calm, fast reader for the people you follow. Slop is hidden before it reaches you.
        </p>
        <Button
          className="mt-space-12 h-space-12! min-h-space-12! w-full rounded-pill! text-base! font-bold!"
          size="lg"
          onClick={() =>
            void host.transport
              .signIn()
              .catch(() => host.failure.set("Sign in could not be started."))
          }
        >
          Sign in
        </Button>
        <p className="mt-space-4 text-sm text-secondary">
          You sign in on the site itself, with your own session. Basalt never sees your password.
        </p>
      </motion.div>
    </div>
  );
}
