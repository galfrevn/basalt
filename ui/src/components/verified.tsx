import { classes } from "@/styles/classes";
import { stroke } from "@/styles/icons";

const seal =
  "M12 2l2.4 1.8 3-.2.9 2.9 2.5 1.7-1 2.8 1 2.8-2.5 1.7-.9 2.9-3-.2L12 22l-2.4-1.8-3 .2-.9-2.9-2.5-1.7 1-2.8-1-2.8 2.5-1.7.9-2.9 3 .2z";
const tick = "m8.5 12 2.5 2.5 4.5-5";

export function Verified({ className }: { className?: string }) {
  return (
    <svg
      className={classes("shrink-0 text-accent", className)}
      viewBox="0 0 24 24"
      role="img"
      aria-label="Verified"
    >
      <path d={seal} fill="currentColor" />
      <path
        d={tick}
        fill="none"
        stroke="var(--accent-foreground)"
        strokeWidth={stroke.strong}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
