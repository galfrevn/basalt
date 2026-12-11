import { classes } from "@/styles/classes";
import { stroke } from "@/styles/icons";

export function Spinner({ label, className }: { label: string; className?: string }) {
  return (
    <span
      className={classes("inline-grid size-spinner place-items-center", className)}
      role="status"
    >
      <svg
        className="size-spinner motion-safe:animate-spin"
        viewBox="0 0 26 26"
        fill="none"
        aria-hidden="true"
      >
        <circle
          className="stroke-spinner-track"
          cx="13"
          cy="13"
          r="11"
          strokeWidth={stroke.spinner}
        />
        <path
          className="stroke-accent"
          d="M13 2a11 11 0 0 1 11 11"
          strokeWidth={stroke.spinner}
          strokeLinecap="round"
        />
      </svg>
      <span className="sr-only">{label}</span>
    </span>
  );
}
