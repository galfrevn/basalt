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
      className="ml-space-2 flex h-status shrink-0 items-center gap-snug rounded-pill bg-surface-raised px-space-2 text-status font-semibold whitespace-nowrap text-secondary shadow-ring"
      role="status"
    >
      <Clock size={iconSize.status} strokeWidth={stroke.strong} aria-hidden="true" />
      {waitingLabel[kind]}
    </span>
  );
}
