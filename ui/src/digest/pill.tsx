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
      className="flex h-control cursor-pointer items-center gap-space-2 rounded-pill bg-accent-subtle px-space-3 text-sm font-medium text-accent transition-colors ease-standard hover:bg-accent hover:text-accent-foreground motion-reduce:transition-none"
      type="button"
      aria-label={`What I missed, ${missed} posts since your last visit`}
      onClick={() => host.navigation.go("digest")}
    >
      <Newspaper size={iconSize.small} strokeWidth={stroke.strong} aria-hidden="true" />
      <span className="@max-pill-label:hidden">What I missed</span>
      <span className="tabular-nums">{missed}</span>
    </button>
  );
});
