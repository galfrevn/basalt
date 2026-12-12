import { classes } from "@/styles/classes";
import { stroke } from "@/styles/icons";

export function Spinner({
  label,
  className,
  isSmall = false,
}: {
  label: string;
  className?: string;
  isSmall?: boolean;
}) {
  const size = isSmall ? "size-spinner-small" : "size-spinner";
  return (
    <span className={classes("inline-grid place-items-center", size, className)} role="status">
      <svg
        className={classes(size, "motion-safe:animate-spin")}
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
