import type { ActionKind, PostIdentifier } from "@basalt/sdk";
import { Clock } from "lucide-react";
import { useSnapshotValue } from "@/host/context";
import { iconSize, stroke } from "@/styles/icons";

const waitingLabel: Record<ActionKind, string> = {
  like: "Like waiting",
  unlike: "Unlike waiting",
  repost: "Repost waiting",
  undoRepost: "Repost waiting",
  bookmark: "Bookmark waiting",
  removeBookmark: "Bookmark waiting",
  reply: "Reply waiting",
};

export function WaitingWish({ post }: { post: PostIdentifier }) {
  const kind = useSnapshotValue((snapshot): ActionKind | null => {
    for (const outgoing of snapshot.outgoing)
      if (outgoing.target === "action" && outgoing.post === post && outgoing.delivery === "waiting")
        return outgoing.kind;
    return null;
  });
  if (kind === null) return null;
  return (
    <span
      className="ml-space-2 flex h-space-8 shrink-0 items-center gap-space-1 rounded-pill border border-border bg-surface-raised px-space-2 text-xs font-bold text-secondary"
      role="status"
    >
      <Clock size={iconSize.tiny} strokeWidth={stroke.strong} aria-hidden="true" />
      {waitingLabel[kind]}
    </span>
  );
}
