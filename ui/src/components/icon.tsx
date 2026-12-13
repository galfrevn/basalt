import type { SVGProps } from "react";
import type { Glyph } from "@/styles/glyphs";
import { iconSize, stroke } from "@/styles/icons";

export function Icon({
  glyph,
  size = iconSize.large,
  strokeWidth = stroke.strong,
  fill = "none",
  ...svg
}: Omit<SVGProps<SVGSVGElement>, "children" | "ref" | "viewBox"> & {
  glyph: Glyph;
  size?: number;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={fill}
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      {...svg}
    >
      <path d={glyph} />
    </svg>
  );
}
