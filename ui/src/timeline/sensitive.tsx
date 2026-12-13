import { iconSize, stroke } from "@/styles/icons";
import { Icon } from "@/components/icon";
import { glyph } from "@/styles/glyphs";

export function SensitiveCover({ onReveal }: { onReveal: () => void }) {
  return (
    <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-space-2 bg-sensitive text-foreground text-sm">
      <Icon
        glyph={glyph.hidden}
        size={iconSize.cover}
        strokeWidth={stroke.regular}
        aria-hidden="true"
      />
      <span>The author marked this as sensitive.</span>
      <button
        type="button"
        className="pressable h-chip cursor-pointer rounded-pill px-tab-inset font-semibold text-foreground text-sm shadow-ring"
        onClick={(event) => {
          event.stopPropagation();
          onReveal();
        }}
      >
        Show
      </button>
    </div>
  );
}
