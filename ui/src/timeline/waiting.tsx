import type { ActionKind, PostIdentifier } from "@basalt/sdk";
import { Clock } from "lucide-react";
import { useSnapshotValue } from "@/host/context";
import { classes } from "@/styles/classes";
import { iconSize, stroke } from "@/styles/icons";
import { chipShape } from "./status";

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
    <span className={classes(chipShape, "text-secondary")} role="status">
      <Clock size={iconSize.status} strokeWidth={stroke.strong} aria-hidden="true" />
      {waitingLabel[kind]}
    </span>
  );
}
