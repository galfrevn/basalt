import { memo } from "react";
import { useHost, useSnapshotValue } from "@/host/context";
import { iconSize, stroke } from "@/styles/icons";
import { Icon } from "@/components/icon";
import { glyph } from "@/styles/glyphs";

export const DigestPill = memo(function DigestPill() {
  const host = useHost();
  const missed = useSnapshotValue((snapshot) => snapshot.missed);
  if (missed === null) return null;
  return (
    <button
      className="pressable flex h-title-action shrink-0 cursor-pointer items-center gap-snug rounded-pill bg-accent-subtle px-cozy text-xs font-semibold text-accent transition-colors ease-standard hover:bg-accent hover:text-accent-foreground motion-reduce:transition-none"
      type="button"
      aria-label={`What I missed, ${missed} posts since your last visit`}
      onClick={() => host.navigation.go("digest")}
    >
      <Icon
        glyph={glyph.missed}
        size={iconSize.action}
        strokeWidth={stroke.strong}
        aria-hidden="true"
      />
      <span className="truncate @max-digest/titlebar:hidden">What I missed</span>
      <span className="tabular-nums opacity-80">{missed}</span>
    </button>
  );
});
