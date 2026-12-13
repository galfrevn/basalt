import { Newspaper } from "lucide-react";
import { memo } from "react";
import { useHost, useSnapshotValue } from "@/host/context";
import { iconSize, stroke } from "@/styles/icons";

export const DigestPill = memo(function DigestPill() {
  const host = useHost();
  const missed = useSnapshotValue((snapshot) => snapshot.missed);
  if (missed === null) return null;
  return (
    <button
      className="pressable flex h-title-action shrink-0 cursor-pointer items-center gap-snug rounded-pill bg-accent-subtle px-space-2 text-xs font-semibold text-accent transition-colors ease-standard hover:bg-accent hover:text-accent-foreground motion-reduce:transition-none"
      type="button"
      aria-label={`What I missed, ${missed} posts since your last visit`}
      onClick={() => host.navigation.go("digest")}
    >
      <Newspaper size={iconSize.action} strokeWidth={stroke.strong} aria-hidden="true" />
      <span className="truncate @max-title/titlebar:hidden">What I missed</span>
      <span className="tabular-nums opacity-80">{missed}</span>
    </button>
  );
});
