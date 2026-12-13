import { iconSize, stroke } from "@/styles/icons";
import { Icon } from "@/components/icon";
import { glyph } from "@/styles/glyphs";

function domainOf(address: string): string {
  try {
    return new URL(address).hostname.replace(/^www\./, "");
  } catch {
    return address;
  }
}

export function LinkCard({ address }: { address: string }) {
  return (
    <div className="flex min-w-0 items-start gap-space-3">
      <span className="grid size-thumbnail-small shrink-0 place-items-center rounded-control bg-surface text-secondary shadow-ring">
        <Icon
          glyph={glyph.globe}
          size={iconSize.small}
          strokeWidth={stroke.regular}
          aria-hidden="true"
        />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-badge-gap">
        <span className="truncate text-sm font-semibold text-foreground">{domainOf(address)}</span>
        <span className="text-xs leading-body wrap-anywhere text-muted">{address}</span>
      </div>
    </div>
  );
}
