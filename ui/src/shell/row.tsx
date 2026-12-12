import type { LucideIcon } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import { Kbd } from "@/components/arc/kbd/kbd";
import { classes } from "@/styles/classes";
import { iconSize, stroke } from "@/styles/icons";

export function Hint({ label, shortcut }: { label: string; shortcut: string | undefined }) {
  return (
    <span className="flex items-center gap-space-2">
      <span>{label}</span>
      {shortcut && <Kbd keys={shortcut} size="sm" />}
    </span>
  );
}

export function Row({
  icon: Icon,
  label,
  isCurrent = false,
  accessory,
  className,
  ...props
}: ComponentProps<"button"> & {
  icon: LucideIcon;
  label: string;
  isCurrent?: boolean;
  accessory?: ReactNode;
}) {
  return (
    <button
      className={classes(
        "relative flex h-row w-full shrink-0 cursor-pointer items-center gap-space-4 overflow-hidden rounded-control pr-space-3 pl-row-inset text-base text-foreground transition-colors ease-standard hover:bg-row-hover active:bg-row-selected motion-reduce:transition-none",
        isCurrent && "bg-row-selected font-bold hover:bg-row-selected",
        className,
      )}
      type="button"
      {...props}
    >
      <Icon
        className="shrink-0"
        size={iconSize.regular}
        strokeWidth={isCurrent ? stroke.strong : stroke.regular}
        aria-hidden="true"
      />
      <span className="min-w-0 flex-1 truncate text-left transition-opacity duration-standard ease-standard group-data-collapsed/sidebar:opacity-0 motion-reduce:transition-none">
        {label}
      </span>
      {accessory}
    </button>
  );
}
