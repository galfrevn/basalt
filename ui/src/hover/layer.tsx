import type { CSSProperties } from "react";
import { createPortal } from "react-dom";
import { useHovercard } from "@/host/context";
import { cardRegion, hoverLayerIdentifier } from "@/host/hover";
import { classes } from "@/styles/classes";
import { LinkCard } from "./link";
import { PersonCard } from "./person";

export function HoverLayer() {
  const hovercard = useHovercard();
  if (hovercard === null) return null;
  const { revision, card, placement } = hovercard;
  const isPerson = card.kind === "person";
  return createPortal(
    <div
      key={revision}
      {...cardRegion}
      id={hoverLayerIdentifier}
      role={isPerson ? "dialog" : "tooltip"}
      aria-label={isPerson ? `@${card.handle}` : undefined}
      data-side={placement.side}
      className={classes(
        "hovercard animate-fade-in bg-background shadow-card",
        isPerson ? "rounded-surface p-space-4" : "rounded-media p-space-3",
      )}
      style={
        {
          "--hover-x": `${placement.x}px`,
          "--hover-y": `${placement.y}px`,
        } as CSSProperties
      }
    >
      {card.kind === "person" ? (
        <PersonCard handle={card.handle} portrait={card.portrait} />
      ) : (
        <LinkCard address={card.address} />
      )}
    </div>,
    document.body,
  );
}
