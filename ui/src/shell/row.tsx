import type { ComponentProps, ReactNode } from "react";
import { classes } from "@/styles/classes";
import { iconSize, stroke } from "@/styles/icons";
import { Icon } from "@/components/icon";
import type { Glyph } from "@/styles/glyphs";

export function Row({
  icon,
  label,
  isCurrent = false,
  accessory,
  className,
  "aria-label": description,
  ...props
}: ComponentProps<"button"> & {
  icon: Glyph;
  label: string;
  isCurrent?: boolean;
  accessory?: ReactNode;
}) {
  return (
    <button
      className={classes(
        "pressable relative flex h-rail-item w-full shrink-0 cursor-pointer items-center gap-cozy rounded-control px-cozy text-sm font-medium tracking-title transition-colors ease-standard motion-reduce:transition-none",
        "group-data-collapsed/sidebar:w-rail-item group-data-collapsed/sidebar:justify-center group-data-collapsed/sidebar:px-0",
        isCurrent
          ? "bg-row-selected text-foreground shadow-ring"
          : "text-secondary hover:text-foreground",
        className,
      )}
      type="button"
      aria-label={description ?? label}
      {...props}
    >
      <Icon
        glyph={icon}
        className="shrink-0"
        size={iconSize.rail}
        strokeWidth={stroke.regular}
        aria-hidden="true"
      />
      <span className="min-w-0 flex-1 truncate text-left transition-opacity duration-standard ease-standard group-data-collapsed/sidebar:hidden motion-reduce:transition-none">
        {label}
      </span>
      {accessory}
    </button>
  );
}
