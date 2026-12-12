import type { CSSProperties } from "react";
import { createPortal } from "react-dom";
import { useHovercard } from "@/host/context";
import { cardRegion, hoverLayerIdentifier } from "@/host/hover";
import { LinkCard } from "./link";
import { PersonCard } from "./person";

export function HoverLayer() {
  const hovercard = useHovercard();
  if (hovercard === null) return null;
  const { revision, card, placement } = hovercard;
  return createPortal(
    <div
      key={revision}
      {...cardRegion}
      id={hoverLayerIdentifier}
      role="tooltip"
      data-side={placement.side}
      className="hovercard animate-fade-in overflow-hidden rounded-surface border border-border bg-surface-raised p-space-4 shadow-floating"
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
