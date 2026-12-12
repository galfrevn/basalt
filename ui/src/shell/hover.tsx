import { lazy } from "react";
import { useIsHoverArmed } from "@/host/context";
import { OnceOpened } from "./dialogs";

const HoverLayer = lazy(() =>
  import("@/hover/layer").then((layer) => ({ default: layer.HoverLayer })),
);

export function Hover() {
  const isArmed = useIsHoverArmed();
  return (
    <OnceOpened isOpen={isArmed}>
      <HoverLayer />
    </OnceOpened>
  );
}
