import type { Ref } from "react";

export function Picture({
  address,
  description,
  width,
  height,
  isZoomed,
  onZoom,
  ref,
}: {
  address: string;
  description: string | null;
  width: number;
  height: number;
  isZoomed: boolean;
  onZoom: () => void;
  ref?: Ref<HTMLImageElement>;
}) {
  return (
    <img
      ref={ref}
      src={address}
      alt={description ?? "Image"}
      width={width || undefined}
      height={height || undefined}
      draggable={false}
      decoding="async"
      className={
        isZoomed
          ? "max-w-none cursor-grab bg-placeholder"
          : "max-h-full max-w-full bg-placeholder object-contain"
      }
      style={
        isZoomed ? { width: width || undefined, height: "auto" } : { width: "auto", height: "auto" }
      }
      onDoubleClick={onZoom}
    />
  );
}
