import type { ActionKind, PostIdentifier } from "@basalt/sdk";
import { useSnapshotValue } from "@/host/context";
import { classes } from "@/styles/classes";
import { iconSize, stroke } from "@/styles/icons";
import { chipShape } from "./status";
import { Icon } from "@/components/icon";
import { glyph } from "@/styles/glyphs";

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
      <Icon
        glyph={glyph.clock}
        size={iconSize.status}
        strokeWidth={stroke.strong}
        aria-hidden="true"
      />
      {waitingLabel[kind]}
    </span>
  );
}
