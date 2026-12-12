import { type RefObject, useEffect } from "react";
import { SizedImage } from "@/components/image";

export function Picture({
  address,
  size,
  description,
  width,
  height,
  isZoomed,
  onZoom,
  ref,
}: {
  address: string;
  size: number;
  description: string | null;
  width: number;
  height: number;
  isZoomed: boolean;
  onZoom: () => void;
  ref: RefObject<HTMLImageElement | null>;
}) {
  useEffect(() => {
    const picture = ref.current;
    return () => picture?.removeAttribute("src");
  }, [ref]);
  return (
    <SizedImage
      ref={ref}
      address={address}
      size={size}
      alt={description ?? "Image"}
      width={width || undefined}
      height={height || undefined}
      className={isZoomed ? "max-w-none cursor-grab" : "max-h-full max-w-full object-contain"}
      style={
        isZoomed ? { width: width || undefined, height: "auto" } : { width: "auto", height: "auto" }
      }
      onDoubleClick={onZoom}
    />
  );
}
