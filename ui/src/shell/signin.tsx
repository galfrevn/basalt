import { Button } from "@/components/arc/button/button";
import { motion, useReducedMotion } from "motion/react";
import { motionTokens } from "@/components/arc/lib/motion-tokens";
import { useHost } from "@/host/context";

export function Signin() {
  const host = useHost();
  const reduced = useReducedMotion();
  return (
    <main className="grid flex-1 place-items-center p-space-8" data-tauri-drag-region>
      <motion.div
        className="flex max-w-column flex-col items-center gap-space-6 text-center"
        initial={reduced ? false : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={
          reduced
            ? { duration: 0 }
            : { duration: motionTokens.duration.considered, ease: [...motionTokens.ease.enter] }
        }
      >
        <svg
          className="size-mark text-foreground"
          viewBox="0 0 72 72"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M12 25 24 18 36 25 36 47 24 54 12 47Z M36 25 48 18 60 25 60 47 48 54 36 47 M24 18 36 11 48 18 M24 54 36 61 48 54 M24 18 24 54 M48 18 48 54"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinejoin="round"
          />
        </svg>
        <h1 className="font-display text-3xl font-bold tracking-display">
          Your timeline, without the noise
        </h1>
        <p className="max-w-prose text-lg text-secondary">
          Basalt shows the people you follow in a calm, fast reader, and hides the slop before it
          reaches you.
        </p>
        <Button
          className="rounded-pill! px-space-8! font-bold!"
          size="lg"
          onClick={() =>
            void host.transport
              .signIn()
              .catch(() => host.failure.set("Sign in could not be started."))
          }
        >
          Sign in
        </Button>
        <p className="text-sm text-secondary">
          You sign in on the site itself. Basalt never sees your password.
        </p>
      </motion.div>
    </main>
  );
}
