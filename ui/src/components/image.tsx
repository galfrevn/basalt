import type { ComponentProps } from "react";
import { useHost } from "@/host/context";
import { classes } from "@/styles/classes";

export function SizedImage({
  address,
  size,
  isLazy = false,
  className,
  ...image
}: Omit<ComponentProps<"img">, "src" | "decoding" | "loading" | "draggable"> & {
  address: string;
  size: number;
  isLazy?: boolean;
}) {
  const host = useHost();
  return (
    <img
      {...image}
      className={classes("bg-placeholder", className)}
      src={host.transport.image(address, size)}
      decoding="async"
      loading={isLazy ? "lazy" : "eager"}
      draggable={false}
    />
  );
}
