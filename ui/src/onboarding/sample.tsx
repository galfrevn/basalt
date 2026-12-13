import type { ReactNode } from "react";
import { Avatar } from "@/components/arc/avatar/avatar";
import { compactNumber } from "@/timeline/number";
import { classes } from "@/styles/classes";
import { stroke } from "@/styles/icons";
import { Verified } from "@/components/verified";
import { Icon } from "@/components/icon";
import { glyph } from "@/styles/glyphs";

const author = { name: "Basalt", handle: "basalt", createdAt: "38m" };
const text = "Press J to select this post. L likes it, B saves it for later.";
const counts = { replies: 64, reposts: 210, likes: 2_800, views: 141_000 };

function Count({
  label,
  value,
  children,
}: {
  label: string;
  value: number | null;
  children: ReactNode;
}) {
  return (
    <span className="flex h-action items-center gap-snug px-space-2">
      {children}
      <span className="sr-only">{label}</span>
      {value !== null && (
        <span className="text-xs tabular-nums" aria-hidden="true">
          {compactNumber(value)}
        </span>
      )}
    </span>
  );
}

export function Sample({
  isSelected,
  isLiked,
  isBookmarked,
}: {
  isSelected: boolean;
  isLiked: boolean;
  isBookmarked: boolean;
}) {
  return (
    <div className="overflow-hidden rounded-media shadow-ring">
      <article
        className="relative border-b border-border-subtle bg-surface-muted px-space-4 pt-control-inset pb-space-2"
        aria-label={`${author.name}, ${author.createdAt}`}
      >
        {isSelected && (
          <span
            className="absolute top-cozy bottom-cozy left-0 w-selection-bar rounded-pill bg-accent"
            aria-hidden="true"
          />
        )}
        <div className="flex gap-space-3">
          <Avatar
            className="size-avatar! shrink-0 border-0! bg-placeholder! text-secondary!"
            name={author.name}
          />
          <div className="flex min-w-0 flex-1 flex-col gap-space-1">
            <div className="flex min-w-0 items-center gap-space-1 text-label whitespace-nowrap">
              <span className="font-semibold tracking-title text-foreground">{author.name}</span>
              <Verified className="size-verified" />
              <span className="text-muted">@{author.handle}</span>
              <span className="text-muted" aria-hidden="true">
                ·
              </span>
              <span className="text-muted tabular-nums">{author.createdAt}</span>
            </div>
            <p className="m-0 text-base text-foreground">{text}</p>
            <div className="-ml-space-2 mt-snug flex h-action max-w-actions items-center justify-between text-muted">
              <Count label="replies" value={counts.replies}>
                <Icon
                  glyph={glyph.reply}
                  className="size-icon-action"
                  strokeWidth={stroke.regular}
                  aria-hidden="true"
                />
              </Count>
              <Count label="reposts" value={counts.reposts}>
                <Icon
                  glyph={glyph.repost}
                  className="size-icon-action"
                  strokeWidth={stroke.regular}
                  aria-hidden="true"
                />
              </Count>
              <Count label={isLiked ? "liked" : "likes"} value={counts.likes + (isLiked ? 1 : 0)}>
                <Icon
                  glyph={glyph.like}
                  className={classes("size-icon-action", isLiked && "text-tone-pink")}
                  strokeWidth={stroke.regular}
                  fill={isLiked ? "currentColor" : "none"}
                  aria-hidden="true"
                />
              </Count>
              <Count label={isBookmarked ? "bookmarked" : "bookmarks"} value={null}>
                <Icon
                  glyph={glyph.bookmark}
                  className={classes("size-icon-action", isBookmarked && "text-accent")}
                  strokeWidth={stroke.regular}
                  fill={isBookmarked ? "currentColor" : "none"}
                  aria-hidden="true"
                />
              </Count>
              <Count label="views" value={counts.views}>
                <Icon
                  glyph={glyph.views}
                  className="size-icon-action"
                  strokeWidth={stroke.regular}
                  aria-hidden="true"
                />
              </Count>
              <span className="grid size-action shrink-0 place-items-center">
                <Icon
                  glyph={glyph.outward}
                  className="size-icon-action"
                  strokeWidth={stroke.regular}
                  aria-hidden="true"
                />
                <span className="sr-only">Open in browser</span>
              </span>
            </div>
          </div>
        </div>
      </article>
    </div>
  );
}
