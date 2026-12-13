import type { ActionKind, Delivery, PostIdentifier } from "@basalt/sdk";
import { useHost, useSnapshotValue } from "@/host/context";
import { classes } from "@/styles/classes";
import { iconSize, stroke } from "@/styles/icons";
import { Icon } from "@/components/icon";
import { glyph } from "@/styles/glyphs";

export const chipShape =
  "ml-space-2 flex h-status shrink-0 items-center gap-snug rounded-pill bg-surface-raised px-space-2 text-status font-semibold whitespace-nowrap shadow-ring";

export const deliveryLabel: Record<Delivery, string> = {
  waiting: "Waiting",
  sending: "Sending",
  failed: "Not sent",
};

const failureLabel: Record<ActionKind, string> = {
  like: "The like did not go through.",
  unlike: "Removing the like did not go through.",
  repost: "The repost did not go through.",
  undoRepost: "Removing the repost did not go through.",
  bookmark: "The bookmark did not go through.",
  removeBookmark: "Removing the bookmark did not go through.",
  reply: "The reply did not go through.",
};

const retried: Partial<Record<ActionKind, "like" | "repost" | "bookmark">> = {
  like: "like",
  unlike: "like",
  repost: "repost",
  undoRepost: "repost",
  bookmark: "bookmark",
  removeBookmark: "bookmark",
};

export function DeliveryChip({ delivery }: { delivery: Delivery }) {
  const shown =
    delivery === "failed" ? glyph.warning : delivery === "sending" ? glyph.loader : glyph.clock;
  return (
    <span
      className={classes(chipShape, delivery === "failed" ? "text-danger" : "text-secondary")}
      role="status"
    >
      <Icon
        glyph={shown}
        size={iconSize.status}
        strokeWidth={stroke.strong}
        className={classes(delivery === "sending" && "motion-safe:animate-spin")}
        aria-hidden="true"
      />
      {deliveryLabel[delivery]}
    </span>
  );
}

export function FailedWish({ post }: { post: PostIdentifier }) {
  const host = useHost();
  const kind = useSnapshotValue((snapshot): ActionKind | null => {
    for (const outgoing of snapshot.outgoing)
      if (outgoing.target === "action" && outgoing.post === post && outgoing.delivery === "failed")
        return outgoing.kind;
    return null;
  });
  if (kind === null) return null;
  const again = retried[kind];
  return (
    <p className="mt-space-2 flex items-center gap-snug text-danger text-xs" role="status">
      <Icon
        glyph={glyph.warning}
        size={iconSize.glyph}
        strokeWidth={stroke.strong}
        aria-hidden="true"
      />
      <span className="min-w-0">{failureLabel[kind]}</span>
      {again && (
        <button
          type="button"
          className="cursor-pointer font-semibold text-foreground underline underline-offset-2"
          onClick={(event) => {
            event.stopPropagation();
            void host.actions[again](post);
          }}
        >
          Try again
        </button>
      )}
    </p>
  );
}
